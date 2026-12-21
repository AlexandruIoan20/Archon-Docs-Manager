import { useEffect, type RefObject } from 'react'
import { useStoreApi, type ReactFlowState } from '@xyflow/react'
import type { DiagramStoreApi } from '../../store/diagram.store'
import { viewportToSvg } from '../export-canvas'
import { hotspotsFor } from '../hotspots'
import { finishRender } from '../render-queue'

type FlowStoreApi = ReturnType<typeof useStoreApi>
type NodeUpdates = Parameters<ReactFlowState['updateNodeInternals']>[0]

/** Steps before giving up: the drawing takes a few React commits, not frames. */
const MAX_TICKS = 2_000

/**
 * The next task, through a message: unlike `requestAnimationFrame`, a
 * ResizeObserver or a timer, it is not paused or throttled while the window
 * is hidden or minimized, so the export goes on in the background.
 */
const nextTask = (): Promise<void> =>
  new Promise((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      resolve()
    }
    channel.port2.postMessage(null)
  })

async function until(ready: () => boolean): Promise<void> {
  for (let tick = 0; tick < MAX_TICKS; tick++) {
    if (ready()) return
    await nextTask()
  }
  throw new Error('The diagram did not draw')
}

/**
 * Measures every node and its handles from the DOM at once. React Flow does
 * this itself on a ResizeObserver, which only fires while frames are painted;
 * a hidden window paints none, and the edges would never appear.
 */
function measureNodes(flow: FlowStoreApi): void {
  const { domNode, updateNodeInternals } = flow.getState()
  const updates: NodeUpdates = new Map()
  for (const element of domNode?.querySelectorAll<HTMLDivElement>('.react-flow__node') ?? []) {
    const id = element.dataset.id
    if (id) updates.set(id, { id, nodeElement: element, force: true })
  }
  updateNodeInternals(updates, { triggerFitView: false })
}

/** Every edge between two existing nodes is drawn, labels included. */
function edgesDrawn(viewport: Element, store: DiagramStoreApi): boolean {
  const { nodes, edges } = store.getState()
  const ids = new Set(nodes.map((node) => node.id))
  const drawable = edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target))
  const labelled = drawable.filter((edge) => typeof edge.label === 'string' && edge.label !== '')
  return (
    viewport.querySelectorAll('.react-flow__edge').length >= drawable.length &&
    viewport.querySelectorAll('.ar-edge-label').length >= labelled.length
  )
}

/**
 * Draws the diagram completely (nodes measured, edges and labels in place,
 * fonts loaded), then captures the viewport as SVG and hands the job back.
 */
export function useCaptureWhenReady(
  jobId: number,
  container: RefObject<HTMLElement | null>,
  store: DiagramStoreApi
): void {
  const flow = useStoreApi()

  useEffect(() => {
    let cancelled = false
    const viewport = (): HTMLElement | null =>
      container.current?.querySelector<HTMLElement>('.react-flow__viewport') ?? null

    const capture = async (): Promise<void> => {
      await until(() => flow.getState().domNode !== null && viewport() !== null)
      measureNodes(flow)
      await until(() => edgesDrawn(viewport()!, store))
      await document.fonts.ready
      if (cancelled) return
      const { nodes } = store.getState()
      const image = await viewportToSvg(viewport()!, nodes, { skipFonts: true })
      if (!cancelled) finishRender(jobId, { ...image, hotspots: hotspotsFor(nodes) })
    }
    capture().catch((error: unknown) => {
      if (!cancelled) finishRender(jobId, error instanceof Error ? error : new Error(String(error)))
    })
    return () => {
      cancelled = true
    }
  }, [jobId, container, store, flow])
}
