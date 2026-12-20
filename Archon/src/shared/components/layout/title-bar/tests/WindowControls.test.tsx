import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createArchonApiMock, type ArchonApiMock } from '@/test/archon-api-mock'
import { WindowControls } from '../WindowControls'

describe('WindowControls', () => {
  let mock: ArchonApiMock

  beforeEach(() => {
    mock = createArchonApiMock()
    window.archon = mock.api
  })

  afterEach(() => {
    delete window.archon
  })

  it('calls the window IPC for each button', () => {
    render(<WindowControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Minimize' }))
    fireEvent.click(screen.getByRole('button', { name: 'Maximize' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(mock.api.window.minimize).toHaveBeenCalledOnce()
    expect(mock.api.window.toggleMaximize).toHaveBeenCalledOnce()
    expect(mock.api.window.close).toHaveBeenCalledOnce()
  })

  it('reads the initial maximized state', async () => {
    mock.api.window.isMaximized.mockResolvedValue(true)
    render(<WindowControls />)

    expect(await screen.findByRole('button', { name: 'Restore' })).toBeInTheDocument()
  })

  it('follows maximize changes pushed by main', async () => {
    render(<WindowControls />)
    await act(async () => {})

    act(() => mock.emit('window:maximized-changed', true))
    expect(screen.getByRole('button', { name: 'Restore' })).toBeInTheDocument()

    act(() => mock.emit('window:maximized-changed', false))
    expect(screen.getByRole('button', { name: 'Maximize' })).toBeInTheDocument()
  })

  it('offers to leave full screen instead of maximizing while in it', async () => {
    render(<WindowControls />)
    await act(async () => {})
    expect(screen.queryByRole('button', { name: 'Exit full screen' })).not.toBeInTheDocument()

    act(() => mock.emit('window:fullscreen-changed', true))
    expect(screen.queryByRole('button', { name: 'Maximize' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Exit full screen' }))
    expect(mock.api.window.toggleFullScreen).toHaveBeenCalledOnce()

    act(() => mock.emit('window:fullscreen-changed', false))
    expect(screen.getByRole('button', { name: 'Maximize' })).toBeInTheDocument()
  })

  it('reads the initial full screen state', async () => {
    mock.api.window.isFullScreen.mockResolvedValue(true)
    render(<WindowControls />)

    expect(await screen.findByRole('button', { name: 'Exit full screen' })).toBeInTheDocument()
  })

  it('unsubscribes on unmount', () => {
    const { unmount } = render(<WindowControls />)
    expect(mock.listenerCount('window:maximized-changed')).toBe(1)
    expect(mock.listenerCount('window:fullscreen-changed')).toBe(1)

    unmount()
    expect(mock.listenerCount('window:maximized-changed')).toBe(0)
    expect(mock.listenerCount('window:fullscreen-changed')).toBe(0)
  })
})
