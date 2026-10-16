import { useEffect, useEffectEvent } from 'react'
import type { LayoutSettings, MinimapSettings, PanelPreference } from '@/core/types'
import { useUiStore, type UiState } from '@/store'
import { useUpdateSettings } from './useSettings'

export const LAYOUT_SAVE_DELAY_MS = 300

const toSettings = ({ panels: { sidebar, inspector }, minimap }: UiState): LayoutSettings => ({
  sidebar: { visible: sidebar.visible, width: sidebar.width },
  inspector: { visible: inspector.visible, width: inspector.width },
  minimap: { width: minimap.width, height: minimap.height }
})

const samePanel = (a: PanelPreference, b: PanelPreference): boolean =>
  a.visible === b.visible && a.width === b.width

const sameMinimap = (a: MinimapSettings, b: MinimapSettings): boolean =>
  a.width === b.width && a.height === b.height

/**
 * Saves panel widths and visibility, and the minimap size. Drawer state is not
 * saved, and nothing is written while an edge or the minimap corner is being
 * dragged: the drop triggers one write.
 * Hydration happens earlier, in `main.tsx` (`hydratePanels`, `hydrateMinimap`).
 */
export function useLayoutPersistence(): void {
  const { mutate: updateSettings } = useUpdateSettings()
  const save = useEffectEvent((layout: LayoutSettings) => updateSettings({ layout }))

  useEffect(() => {
    let timer: number | undefined

    const unsubscribe = useUiStore.subscribe((state, prev) => {
      const panelsChanged =
        !samePanel(state.panels.sidebar, prev.panels.sidebar) ||
        !samePanel(state.panels.inspector, prev.panels.inspector) ||
        !sameMinimap(state.minimap, prev.minimap)
      const dragEnded = prev.panelResizing && !state.panelResizing
      if (!panelsChanged && !dragEnded) return

      window.clearTimeout(timer)
      if (state.panelResizing) return
      timer = window.setTimeout(() => {
        const current = useUiStore.getState()
        if (!current.panelResizing) save(toSettings(current))
      }, LAYOUT_SAVE_DELAY_MS)
    })

    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [])
}
