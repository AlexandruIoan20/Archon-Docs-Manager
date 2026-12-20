import { fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it } from 'vitest'
import { useDragPan } from '../useDragPan'

function Scroller(): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const { panning, ...handlers } = useDragPan(ref)
  return (
    <div ref={ref} data-testid="scroller" data-panning={panning || undefined} {...handlers}>
      <div data-testid="content" />
    </div>
  )
}

/** jsdom does no layout: give the scroller plain, writable scroll offsets. */
function renderScroller(): { scroller: HTMLElement; content: HTMLElement } {
  render(<Scroller />)
  const scroller = screen.getByTestId('scroller')
  Object.defineProperty(scroller, 'scrollLeft', { value: 100, writable: true })
  Object.defineProperty(scroller, 'scrollTop', { value: 50, writable: true })
  return { scroller, content: screen.getByTestId('content') }
}

describe('useDragPan', () => {
  it('scrolls against the drag, so the content follows the pointer', () => {
    const { scroller, content } = renderScroller()
    fireEvent.pointerDown(content, { pointerId: 1, button: 0, clientX: 200, clientY: 200 })
    expect(scroller).toHaveAttribute('data-panning')

    fireEvent.pointerMove(content, { pointerId: 1, clientX: 170, clientY: 220 })
    expect(scroller.scrollLeft).toBe(130)
    expect(scroller.scrollTop).toBe(30)

    fireEvent.pointerUp(content, { pointerId: 1, clientX: 170, clientY: 220 })
    expect(scroller).not.toHaveAttribute('data-panning')
    fireEvent.pointerMove(content, { pointerId: 1, clientX: 0, clientY: 0 })
    expect(scroller.scrollLeft).toBe(130)
  })

  it('pans with the middle button too, not the right one', () => {
    const { scroller, content } = renderScroller()
    fireEvent.pointerDown(content, { pointerId: 1, button: 2, clientX: 0, clientY: 0 })
    expect(scroller).not.toHaveAttribute('data-panning')
    fireEvent.pointerDown(content, { pointerId: 1, button: 1, clientX: 0, clientY: 0 })
    expect(scroller).toHaveAttribute('data-panning')
  })

  it('leaves a press on the scroller itself (its scrollbar) alone', () => {
    const { scroller } = renderScroller()
    fireEvent.pointerDown(scroller, { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    expect(scroller).not.toHaveAttribute('data-panning')
  })

  it('ignores moves of another pointer and stops on cancel', () => {
    const { scroller, content } = renderScroller()
    fireEvent.pointerDown(content, { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(content, { pointerId: 2, clientX: 50, clientY: 50 })
    expect(scroller.scrollLeft).toBe(100)
    fireEvent.pointerCancel(content, { pointerId: 1 })
    expect(scroller).not.toHaveAttribute('data-panning')
  })
})
