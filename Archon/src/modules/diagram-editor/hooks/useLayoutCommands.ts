import { useMemo } from 'react'
import { useUiStore } from '@/store'
import { usePlatform } from '@/shared/hooks/usePlatform'
import { formatShortcut } from '@/shared/utils/platform'
import type { SizeMode } from '../constants/layout-commands'
import type { DiagramStoreApi } from '../store/diagram.store'
import type { AlignMode, DistributeAxis } from '../utils/align'
import type { LayoutDirection } from '../utils/auto-layout'
import { createCanvasMeasurer, whenFontsReady } from '../utils/text-metrics'

export interface LayoutCommands {
  align: (mode: AlignMode) => void
  distribute: (axis: DistributeAxis) => void
  arrange: (direction: LayoutDirection) => void
  shrinkToFit: () => void
  shrinkToLargest: () => void
  /** `shrinkToFit` or `shrinkToLargest`, for the menus. */
  size: (mode: SizeMode) => void
}

// One measurer for the app: its cache serves every diagram.
let measurer: ReturnType<typeof createCanvasMeasurer> | null = null
const measure: ReturnType<typeof createCanvasMeasurer> = (text, font) =>
  (measurer ??= createCanvasMeasurer())(text, font)

/** Align, distribute, arrange and size with their toasts: shortcuts, panel, menus and toolbar. */
export function useLayoutCommands(store: DiagramStoreApi | null): LayoutCommands {
  const platform = usePlatform()
  return useMemo(() => {
    const notify = (message: string): void => useUiStore.getState().notify(message)
    const selected = (): number => store?.getState().nodes.filter((n) => n.selected).length ?? 0
    const undoHint = `${formatShortcut(platform, 'Z')} to undo`
    // Measured once the bundled font is in: before, the text would size in a fallback font.
    const resize = (run: () => number, done: string): void =>
      whenFontsReady(() => {
        if (run() === 0) return notify('Nothing to resize')
        notify(`${done} — ${undoHint}`)
      })
    const shrinkToFit = (): void => {
      if (store) resize(() => store.getState().shrinkToFit(measure), 'Shapes fitted to their text')
    }
    const shrinkToLargest = (): void => {
      if (store) {
        resize(() => store.getState().shrinkToLargest(measure), 'Shapes sized to the largest text')
      }
    }
    return {
      align: (mode) => {
        if (!store) return
        if (selected() < 2) return notify('Select two or more nodes to align')
        store.getState().alignSelection(mode)
      },
      distribute: (axis) => {
        if (!store) return
        if (selected() < 3) return notify('Select three or more nodes to distribute')
        store.getState().distributeSelection(axis)
      },
      arrange: (direction) => {
        if (!store) return
        const scope = selected() > 1 ? 'Selection' : 'Diagram'
        if (!store.getState().arrange(direction)) return notify('Nothing to arrange')
        notify(`${scope} arranged — ${undoHint}`)
      },
      shrinkToFit,
      shrinkToLargest,
      size: (mode) => (mode === 'fit' ? shrinkToFit() : shrinkToLargest())
    }
  }, [store, platform])
}
