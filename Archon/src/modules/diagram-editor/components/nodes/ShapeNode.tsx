import { memo } from 'react'
import type { NodeProps } from '@xyflow/react'
import { cn } from '@/shared/utils/cn'
import { NODE_KINDS } from '../../constants/node-kinds'
import { WRAP_CHARS } from '../../constants/node-metrics'
import type { FlowNode } from '../../utils/graph-mapping'
import { wrapped } from '../../utils/text-metrics'
import { NodeHandles } from './NodeHandles'
import { NodeLinkBadge } from './NodeLinkBadge'
import { NodeResizeChrome } from './NodeResizeChrome'
import { shapeStyle } from './shape-style'

/** Rectangle, ellipse or free text; resizable while selected. */
function ShapeNodeComponent({ type, data, selected }: NodeProps<FlowNode>): React.JSX.Element {
  const text = type === 'text'
  return (
    <>
      <NodeResizeChrome type={type} selected={selected} />
      <div
        role="group"
        aria-label={`${NODE_KINDS[type].label} ${data.label}`.trim()}
        style={shapeStyle(data, text)}
        className={cn(
          'ar-shape',
          type === 'shape-ellipse' && 'ar-shape--ellipse',
          text && 'ar-shape--text'
        )}
      >
        {data.label && (
          <span className="ar-shape-label">{wrapped(data.label, WRAP_CHARS.shape)}</span>
        )}
      </div>
      {!text && <NodeHandles />}
      <NodeLinkBadge link={data.link} />
    </>
  )
}

export const ShapeNode = memo(ShapeNodeComponent)
