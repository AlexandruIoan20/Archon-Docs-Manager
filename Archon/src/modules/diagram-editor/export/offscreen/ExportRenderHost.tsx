import { useEffect, useSyncExternalStore, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { attachRenderHost, currentRender, subscribeRender } from '../render-queue'
import { ReadOnlyCanvas } from './ReadOnlyCanvas'

/**
 * Laid out (the capture needs real sizes) but off screen and out of reach:
 * `display: none` would leave nothing to measure.
 */
const HOST_STYLE: CSSProperties = {
  position: 'fixed',
  top: 0,
  left: -100_000,
  width: 1600,
  height: 1200,
  opacity: 0,
  pointerEvents: 'none',
  overflow: 'hidden',
  contain: 'strict'
}

/**
 * Draws the diagrams the HTML export asks for (plan 24), one at a time.
 * Mounted once in `App.tsx`, inside the app's providers, so nodes see the
 * same settings and theme as on the canvas.
 */
export function ExportRenderHost(): React.JSX.Element | null {
  useEffect(() => attachRenderHost(), [])
  const job = useSyncExternalStore(subscribeRender, currentRender)
  if (!job) return null
  return createPortal(
    <div aria-hidden inert data-export-host="" style={HOST_STYLE}>
      <ReadOnlyCanvas key={job.id} job={job} />
    </div>,
    document.body
  )
}
