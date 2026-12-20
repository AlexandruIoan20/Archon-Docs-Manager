import { useEffect, useState } from 'react'
import { ipcClient } from '@/core/ipc/ipc-client'

/** Whether the window fills the screen (F11, or macOS's green button). */
export function useFullScreen(): boolean {
  const [fullScreen, setFullScreen] = useState(false)

  useEffect(() => {
    if (!ipcClient.isAvailable()) return
    let active = true
    void ipcClient.window.isFullScreen().then((value) => {
      if (active) setFullScreen(value)
    })
    const unsubscribe = ipcClient.on('window:fullscreen-changed', setFullScreen)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return fullScreen
}
