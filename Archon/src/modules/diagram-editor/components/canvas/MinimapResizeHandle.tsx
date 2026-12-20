import { Panel } from '@xyflow/react'
import { cn } from '@/shared/utils/cn'
import type { CornerResize } from '../../hooks/useCornerResize'
import type { Size } from '../../utils/minimap-size'

export interface MinimapResizeHandleProps {
  /** The size the minimap is shown at. */
  size: Size
  resize: CornerResize
}

/**
 * A frame laid exactly over the minimap (same corner, same size) that lets
 * the pointer through except at its top-left grip: the minimap draws its own
 * panel and takes no children, so the grip cannot go inside it.
 */
export function MinimapResizeHandle({ size, resize }: MinimapResizeHandleProps): React.JSX.Element {
  const label = `${size.width} × ${size.height}`
  return (
    <Panel
      position="bottom-right"
      className={cn('ar-minimap-frame', resize.resizing && 'ar-minimap-frame--resizing')}
      style={{ width: size.width, height: size.height }}
    >
      <div
        role="separator"
        aria-label="Resize minimap"
        aria-valuetext={label}
        tabIndex={0}
        className="ar-minimap-handle nodrag nopan"
        {...resize.handleProps}
      >
        <svg aria-hidden viewBox="0 0 12 12" width={12} height={12}>
          <path d="M2 8 8 2M2 11 11 2" />
        </svg>
      </div>
      {resize.resizing && <span className="ar-minimap-size">{label}</span>}
    </Panel>
  )
}
