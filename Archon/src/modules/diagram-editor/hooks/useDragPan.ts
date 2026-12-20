import { useRef, useState, type PointerEvent, type RefObject } from 'react'

interface PanState {
  pointerId: number
  x: number
  y: number
  scrollLeft: number
  scrollTop: number
}

export interface DragPan {
  /** A drag is under way: show the closed hand. */
  panning: boolean
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  onPointerMove: (event: PointerEvent<HTMLElement>) => void
  onPointerUp: (event: PointerEvent<HTMLElement>) => void
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void
}

/**
 * Press and drag (left or middle button) to scroll `ref`'s element, as with a
 * hand tool: the content follows the pointer.
 */
export function useDragPan(ref: RefObject<HTMLElement | null>): DragPan {
  const pan = useRef<PanState | null>(null)
  const [panning, setPanning] = useState(false)

  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    const element = ref.current
    if (!element || (event.button !== 0 && event.button !== 1)) return
    // A press on the element itself, not its content, is on a scrollbar: it scrolls as usual.
    if (event.target === element) return
    event.preventDefault()
    element.setPointerCapture?.(event.pointerId)
    pan.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrollLeft: element.scrollLeft,
      scrollTop: element.scrollTop
    }
    setPanning(true)
  }

  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    const state = pan.current
    const element = ref.current
    if (!state || !element || state.pointerId !== event.pointerId) return
    element.scrollLeft = state.scrollLeft - (event.clientX - state.x)
    element.scrollTop = state.scrollTop - (event.clientY - state.y)
  }

  const end = (event: PointerEvent<HTMLElement>): void => {
    if (pan.current?.pointerId !== event.pointerId) return
    pan.current = null
    setPanning(false)
  }

  return { panning, onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end }
}
