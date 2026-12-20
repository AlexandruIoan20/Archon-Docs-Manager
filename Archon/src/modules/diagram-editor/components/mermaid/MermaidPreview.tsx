import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { EmptyState } from '@/shared/components/ui'
import { cn } from '@/shared/utils/cn'
import { useDragPan } from '../../hooks/useDragPan'
import type { MermaidRender } from '../../hooks/useMermaidRender'
import { useDiagramStore } from '../../store/DiagramStoreProvider'
import { naturalSvgWidth } from '../../utils/svg-size'
import { PREVIEW_ZOOM, wheelZoom } from '../../utils/zoom'
import { ZoomBar } from '../canvas/ZoomBar'
import { MermaidError } from './MermaidError'
import '../../styles/mermaid.css'

export interface MermaidPreviewProps {
  render: MermaidRender
  /** Narrow: the error pill moves up, clear of the zoom bar. */
  narrow?: boolean
}

/** Where the cursor was over the diagram, as a fraction of its size. */
interface ZoomAnchor {
  clientX: number
  clientY: number
  fx: number
  fy: number
}

/**
 * The rendered SVG, centred on the dot grid. Ctrl/⌘ + wheel or the zoom bar
 * zoom it; dragging it moves it around.
 */
export function MermaidPreview({ render, narrow = false }: MermaidPreviewProps): React.JSX.Element {
  const zoom = useDiagramStore((s) => s.previewZoom)
  const setZoom = useDiagramStore((s) => s.setPreviewZoom)
  const scrollRef = useRef<HTMLDivElement>(null)
  const diagramRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef(zoom)
  const anchorRef = useRef<ZoomAnchor | null>(null)
  const width = useMemo(() => (render.svg ? naturalSvgWidth(render.svg) : null), [render.svg])
  const { panning, ...panHandlers } = useDragPan(scrollRef)

  useLayoutEffect(() => {
    zoomRef.current = zoom
  }, [zoom])

  // Not a React handler: those are passive, and the page must not zoom too.
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const onWheel = (event: WheelEvent): void => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const next = wheelZoom(zoomRef.current, event.deltaY, PREVIEW_ZOOM)
      if (next === zoomRef.current) return
      const box = diagramRef.current?.getBoundingClientRect()
      anchorRef.current =
        box && box.width > 0 && box.height > 0
          ? {
              clientX: event.clientX,
              clientY: event.clientY,
              fx: (event.clientX - box.left) / box.width,
              fy: (event.clientY - box.top) / box.height
            }
          : null
      zoomRef.current = next
      setZoom(next)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [setZoom])

  // After a wheel zoom, scroll so the point under the cursor stays under it.
  useLayoutEffect(() => {
    const anchor = anchorRef.current
    anchorRef.current = null
    const scroller = scrollRef.current
    const box = diagramRef.current?.getBoundingClientRect()
    if (!anchor || !scroller || !box) return
    scroller.scrollLeft += box.left + anchor.fx * box.width - anchor.clientX
    scroller.scrollTop += box.top + anchor.fy * box.height - anchor.clientY
  }, [zoom])

  return (
    <div className="mermaid-preview relative flex min-h-0 min-w-0 flex-1">
      <div
        ref={scrollRef}
        data-testid="mermaid-preview"
        data-panning={panning || undefined}
        className={cn(
          'min-h-0 flex-1 overflow-auto',
          render.svg && 'select-none',
          render.svg && (panning ? 'cursor-grabbing' : 'cursor-grab')
        )}
        {...(render.svg ? panHandlers : {})}
      >
        {/* As wide as the zoomed diagram, and at least the pane: it scrolls, never shrinks it. */}
        <div className="flex min-h-full w-max min-w-full items-center justify-center p-8">
          {render.svg ? (
            <div
              ref={diagramRef}
              className="shrink-0"
              // Mermaid output at `securityLevel: 'strict'` is sanitised.
              dangerouslySetInnerHTML={{ __html: render.svg }}
              style={{ zoom, width: width ?? undefined }}
            />
          ) : (
            <EmptyState>{render.loading ? 'Rendering…' : 'Nothing to preview yet.'}</EmptyState>
          )}
        </div>
      </div>
      <ZoomBar zoom={zoom} onZoom={setZoom} limits={PREVIEW_ZOOM} />
      <MermaidError error={render.error} raised={narrow} />
    </div>
  )
}
