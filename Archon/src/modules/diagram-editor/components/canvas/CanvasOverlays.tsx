import { useState } from 'react'
import { MINIMAP_SIZE } from '@/core/constants/layout.constants'
import { useUiStore } from '@/store'
import { toolHint } from '../../constants/tools'
import { useCornerResize } from '../../hooks/useCornerResize'
import { useDiagramStore } from '../../store/DiagramStoreProvider'
import { hintRaised, MINIMAP_MIN } from '../../utils/canvas-layout'
import { clampMinimapSize } from '../../utils/minimap-size'
import { CanvasHint } from './CanvasHint'
import { CanvasMinimap } from './CanvasMinimap'
import { MinimapResizeHandle } from './MinimapResizeHandle'
import { ZoomControls } from './ZoomControls'

export interface CanvasOverlaysProps {
  width: number
  height: number
}

/** Zoom controls, minimap (with its resize grip) and hint, laid out for the canvas size. */
export function CanvasOverlays({ width, height }: CanvasOverlaysProps): React.JSX.Element {
  const [forceMinimap, setForceMinimap] = useState(false)
  const hint = useDiagramStore((s) => toolHint(s.tool, s.connectFrom))
  const desired = useUiStore((s) => s.minimap)
  const setMinimapSize = useUiStore((s) => s.setMinimapSize)
  const resetMinimapSize = useUiStore((s) => s.resetMinimapSize)
  const setPanelResizing = useUiStore((s) => s.setPanelResizing)
  const canvas = { width, height }
  const shown = clampMinimapSize(desired, canvas)
  const resize = useCornerResize({
    size: shown,
    // What is stored is what shows: a drag past the canvas share stops there.
    onChange: (size) => setMinimapSize(clampMinimapSize(size, canvas)),
    onReset: resetMinimapSize,
    onDragChange: setPanelResizing
  })

  // Unmeasured (0) counts as roomy: the first frame must not flash a layout change.
  const share = MINIMAP_SIZE.maxCanvasShare
  const cramped =
    width > 0 &&
    height > 0 &&
    (width < MINIMAP_MIN.width ||
      height < MINIMAP_MIN.height ||
      width < shown.width / share ||
      height < shown.height / share)
  const showMinimap = !cramped || forceMinimap

  return (
    <>
      <ZoomControls
        minimapToggle={
          cramped
            ? { shown: forceMinimap, onToggle: () => setForceMinimap((value) => !value) }
            : undefined
        }
      />
      {showMinimap && (
        <>
          <CanvasMinimap size={shown} resizing={resize.resizing} />
          <MinimapResizeHandle size={shown} resize={resize} />
        </>
      )}
      <CanvasHint text={hint} raised={hintRaised(width, showMinimap ? shown.width : 0)} />
    </>
  )
}
