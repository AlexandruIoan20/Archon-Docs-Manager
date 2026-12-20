import type { ArchonDiagram, RenderedDiagram } from '@/core/types'

/** One canvas diagram waiting to be drawn off screen. */
export interface RenderJob {
  id: number
  file: ArchonDiagram
}

interface PendingJob extends RenderJob {
  resolve: (result: RenderedDiagram) => void
  reject: (error: Error) => void
  timer?: ReturnType<typeof setTimeout>
}

/** A diagram that has not drawn by then is reported, not waited on forever. */
export const RENDER_TIMEOUT_MS = 15_000

let nextId = 1
const queue: PendingJob[] = []
let current: PendingJob | null = null
let hostMounted = false
const listeners = new Set<() => void>()

const emit = (): void => listeners.forEach((listener) => listener())

/** One job at a time: the host holds a single React Flow, so memory stays flat. */
function pump(): void {
  if (current || queue.length === 0) return
  const job = queue.shift()!
  current = job
  job.timer = setTimeout(
    () => finishRender(job.id, new Error('Timed out drawing the diagram')),
    RENDER_TIMEOUT_MS
  )
  emit()
}

/** Draws a canvas diagram through `ExportRenderHost`; one call at a time is drawn. */
export function enqueueRender(file: ArchonDiagram): Promise<RenderedDiagram> {
  if (!hostMounted) return Promise.reject(new Error('The export renderer is not mounted'))
  return new Promise((resolve, reject) => {
    queue.push({ id: nextId++, file, resolve, reject })
    pump()
  })
}

/** Called by the host when the job is drawn (or failed); starts the next one. */
export function finishRender(id: number, outcome: RenderedDiagram | Error): void {
  if (current?.id !== id) return
  const job = current
  clearTimeout(job.timer)
  current = null
  if (outcome instanceof Error) job.reject(outcome)
  else job.resolve(outcome)
  emit()
  pump()
}

export function currentRender(): RenderJob | null {
  return current
}

export function subscribeRender(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The host announces itself; without it every job fails at once. */
export function attachRenderHost(): () => void {
  hostMounted = true
  return () => {
    hostMounted = false
    const dropped = [...(current ? [current] : []), ...queue.splice(0)]
    current = null
    for (const job of dropped) {
      clearTimeout(job.timer)
      job.reject(new Error('The export renderer was closed'))
    }
    emit()
  }
}
