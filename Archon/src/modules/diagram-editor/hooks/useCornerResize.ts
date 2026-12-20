import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent
} from 'react'
import { MINIMAP_RESIZE_STEP } from '@/core/constants/layout.constants'
import { resizeFromTopLeft, type Size } from '../utils/minimap-size'

export interface CornerResizeOptions {
  /** The size shown now: a drag starts from it. */
  size: Size
  onChange: (size: Size) => void
  /** Double-click or Enter: back to the default size. */
  onReset: () => void
  onDragChange?: (dragging: boolean) => void
}

export interface CornerResize {
  resizing: boolean
  handleProps: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void
    onPointerMove: (event: PointerEvent<HTMLElement>) => void
    onPointerUp: (event: PointerEvent<HTMLElement>) => void
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
    onDoubleClick: () => void
  }
}

interface Drag {
  pointerId: number
  x: number
  y: number
  start: Size
}

/**
 * Resizing from a top-left corner handle: pointer drag (Shift keeps the
 * ratio), arrow keys (Shift: larger steps), Enter or double-click to reset.
 * Pointer positions are in CSS px: the interface zoom (`setZoomFactor`)
 * already scales them, so no correction is needed.
 */
export function useCornerResize({
  size,
  onChange,
  onReset,
  onDragChange
}: CornerResizeOptions): CornerResize {
  const drag = useRef<Drag | null>(null)
  const [resizing, setResizing] = useState(false)

  const end = (event: PointerEvent<HTMLElement>): void => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return
    drag.current = null
    setResizing(false)
    onDragChange?.(false)
  }

  // Unmounting mid-drag (the minimap hidden) must not leave persistence waiting.
  const release = useEffectEvent(() => {
    if (drag.current) onDragChange?.(false)
  })
  useEffect(() => () => release(), [])

  return {
    resizing,
    handleProps: {
      onPointerDown: (event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        event.currentTarget.setPointerCapture?.(event.pointerId)
        drag.current = {
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          start: size
        }
        setResizing(true)
        onDragChange?.(true)
      },
      onPointerMove: (event) => {
        const state = drag.current
        if (!state || state.pointerId !== event.pointerId) return
        onChange(
          resizeFromTopLeft(
            state.start,
            { x: event.clientX - state.x, y: event.clientY - state.y },
            { keepRatio: event.shiftKey }
          )
        )
      },
      onPointerUp: end,
      onPointerCancel: end,
      onKeyDown: (event) => {
        const step = event.shiftKey ? MINIMAP_RESIZE_STEP.large : MINIMAP_RESIZE_STEP.small
        // The handle sits on the top-left corner: left and up grow the minimap.
        const next: Record<string, Size> = {
          ArrowLeft: { ...size, width: size.width + step },
          ArrowRight: { ...size, width: size.width - step },
          ArrowUp: { ...size, height: size.height + step },
          ArrowDown: { ...size, height: size.height - step }
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          onReset()
        } else if (next[event.key]) {
          event.preventDefault()
          onChange(next[event.key]!)
        }
      },
      onDoubleClick: onReset
    }
  }
}
