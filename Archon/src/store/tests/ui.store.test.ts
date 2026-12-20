import { beforeEach, describe, expect, it } from 'vitest'
import { useUiStore } from '../ui.store'

const initialState = useUiStore.getState()
const panels = (): ReturnType<typeof useUiStore.getState>['panels'] => useUiStore.getState().panels

describe('ui.store', () => {
  beforeEach(() => {
    useUiStore.setState(initialState, true)
  })

  it('starts with both panels visible at their default widths', () => {
    expect(panels().sidebar).toEqual({ visible: true, width: 260, overlayOpen: false })
    expect(panels().inspector).toEqual({ visible: true, width: 240, overlayOpen: false })
  })

  it('toggles visibility when the panel has room', () => {
    useUiStore.getState().togglePanel('inspector', false)
    expect(panels().inspector.visible).toBe(false)
    useUiStore.getState().togglePanel('inspector', false)
    expect(panels().inspector.visible).toBe(true)
  })

  it('toggles only the drawer when space hid the panel', () => {
    const { togglePanel } = useUiStore.getState()
    togglePanel('inspector', true)
    expect(panels().inspector).toMatchObject({ visible: true, overlayOpen: true })
    expect(useUiStore.getState().lastOverlay).toBe('inspector')

    togglePanel('inspector', true)
    expect(panels().inspector).toMatchObject({ visible: true, overlayOpen: false })
  })

  it('opens a drawer for a panel the user had closed', () => {
    const { togglePanel } = useUiStore.getState()
    togglePanel('sidebar', false)
    togglePanel('sidebar', true)
    expect(panels().sidebar).toMatchObject({ visible: true, overlayOpen: true })
  })

  it('keeps drawers mutually exclusive', () => {
    const { togglePanel } = useUiStore.getState()
    togglePanel('sidebar', true)
    togglePanel('inspector', true)
    expect(panels().sidebar.overlayOpen).toBe(false)
    expect(panels().inspector.overlayOpen).toBe(true)
    expect(useUiStore.getState().lastOverlay).toBe('inspector')
  })

  it('clamps panel widths to their limits', () => {
    const { setPanelWidth } = useUiStore.getState()
    setPanelWidth('sidebar', 1000)
    expect(panels().sidebar.width).toBe(420)
    setPanelWidth('sidebar', 10)
    expect(panels().sidebar.width).toBe(200)
    setPanelWidth('inspector', 100)
    expect(panels().inspector.width).toBe(220)
    setPanelWidth('inspector', 300.6)
    expect(panels().inspector.width).toBe(301)
  })

  it('resets a width to its default', () => {
    const { setPanelWidth, resetPanelWidth } = useUiStore.getState()
    setPanelWidth('inspector', 380)
    resetPanelWidth('inspector')
    expect(panels().inspector.width).toBe(240)
  })

  it('closes drawers without touching visibility', () => {
    const { togglePanel, closeOverlays, closeOverlay } = useUiStore.getState()
    togglePanel('sidebar', true)
    closeOverlays()
    expect(panels().sidebar).toMatchObject({ visible: true, overlayOpen: false })

    togglePanel('inspector', true)
    closeOverlay('inspector')
    expect(panels().inspector).toMatchObject({ visible: true, overlayOpen: false })
  })

  it('opens and closes modals', () => {
    const { openModal, closeModal } = useUiStore.getState()
    openModal('new-diagram')
    expect(useUiStore.getState().activeModal).toBe('new-diagram')
    closeModal()
    expect(useUiStore.getState().activeModal).toBeNull()
  })

  it('hydrates saved panels and brings widths back within limits', () => {
    const { togglePanel, hydratePanels } = useUiStore.getState()
    togglePanel('sidebar', true)
    hydratePanels({
      sidebar: { visible: false, width: 9000 },
      inspector: { visible: true, width: 12 },
      minimap: { width: 120, height: 80 }
    })
    expect(panels().sidebar).toEqual({ visible: false, width: 420, overlayOpen: false })
    expect(panels().inspector).toEqual({ visible: true, width: 220, overlayOpen: false })
    expect(useUiStore.getState().lastOverlay).toBeNull()
  })

  it('keeps the minimap size within its limits, resets and hydrates it', () => {
    const { setMinimapSize, resetMinimapSize, hydrateMinimap } = useUiStore.getState()
    setMinimapSize({ width: 300.4, height: 200 })
    expect(useUiStore.getState().minimap).toEqual({ width: 300, height: 200 })
    setMinimapSize({ width: 9000, height: 10 })
    expect(useUiStore.getState().minimap).toEqual({ width: 480, height: 80 })
    resetMinimapSize()
    expect(useUiStore.getState().minimap).toEqual({ width: 120, height: 80 })
    hydrateMinimap({ width: 50, height: 400 })
    expect(useUiStore.getState().minimap).toEqual({ width: 120, height: 320 })
  })

  it('mirrors the resolved theme', () => {
    useUiStore.getState().setResolvedTheme('light')
    expect(useUiStore.getState().resolvedTheme).toBe('light')
  })

  it('shows a toast and replaces it with the next one', () => {
    const { notify } = useUiStore.getState()
    notify('Folder created')
    const first = useUiStore.getState().toast
    expect(first).toMatchObject({ message: 'Folder created', tone: 'info' })

    notify('Export failed', 'error')
    const second = useUiStore.getState().toast
    expect(second).toMatchObject({ message: 'Export failed', tone: 'error' })
    expect(second?.id).not.toBe(first?.id)
  })

  it('gives a repeated message a new id', () => {
    const { notify } = useUiStore.getState()
    notify('Node added')
    const first = useUiStore.getState().toast?.id
    notify('Node added')
    expect(useUiStore.getState().toast?.id).not.toBe(first)
  })

  it('dismisses the toast', () => {
    useUiStore.getState().notify('Node added')
    useUiStore.getState().dismissToast()
    expect(useUiStore.getState().toast).toBeNull()
  })
})
