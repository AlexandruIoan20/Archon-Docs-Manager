import { MiniMap } from '@xyflow/react'
import { cn } from '@/shared/utils/cn'
import { nodeColor } from '../../constants/node-kinds'
import type { FlowNode } from '../../utils/graph-mapping'
import type { Size } from '../../utils/minimap-size'

// Node colors are data (the semantic palette): the node's own, or its kind's.
const minimapColor = (node: FlowNode): string => nodeColor(node.type, node.data.color)
const nodeStroke = (node: FlowNode): string => (node.selected ? 'var(--accent)' : 'transparent')

export interface CanvasMinimapProps {
  /** Shown size (120×80 by default); React Flow draws its SVG and view box from it. */
  size: Size
  resizing?: boolean
}

/** Overview at the bottom right; pannable, zoomable and resizable from its free corner. */
export function CanvasMinimap({ size, resizing = false }: CanvasMinimapProps): React.JSX.Element {
  return (
    <MiniMap<FlowNode>
      position="bottom-right"
      ariaLabel="Diagram overview"
      className={cn('ar-minimap', resizing && 'ar-minimap--resizing')}
      style={{ width: size.width, height: size.height }}
      nodeColor={minimapColor}
      nodeStrokeColor={nodeStroke}
      nodeStrokeWidth={1.5}
      nodeBorderRadius={2}
      pannable
      zoomable
    />
  )
}
