import { NodeResizer } from '@xyflow/react'
import type { DiagramNodeType } from '@/core/types'
import { NODE_KINDS } from '../../constants/node-kinds'

/** Resize handles and lines around a selected node, down to its kind's smallest size. */
export function NodeResizeChrome({
  type,
  selected
}: {
  type: DiagramNodeType
  selected: boolean | undefined
}): React.JSX.Element {
  const { minSize } = NODE_KINDS[type] ?? NODE_KINDS.element
  return (
    <NodeResizer
      isVisible={Boolean(selected)}
      minWidth={minSize.width}
      minHeight={minSize.height}
      lineClassName="ar-resize-line"
      handleClassName="ar-resize-handle"
    />
  )
}
