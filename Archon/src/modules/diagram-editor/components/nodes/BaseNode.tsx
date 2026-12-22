import { memo } from 'react'
import type { NodeProps } from '@xyflow/react'
import { Icon } from '@/shared/components/icons'
import { cn } from '@/shared/utils/cn'
import { NODE_KINDS, nodeColor, nodeIcon } from '../../constants/node-kinds'
import { WRAP_CHARS } from '../../constants/node-metrics'
import { useDiagramStore } from '../../store/DiagramStoreProvider'
import type { FlowNode } from '../../utils/graph-mapping'
import { wrapped } from '../../utils/text-metrics'
import { useDiagramStyle } from '../diagram-style'
import { getNodeSkin } from './node-skin'
import { NodeHandles } from './NodeHandles'
import { NodeLinkBadge } from './NodeLinkBadge'
import { NodeResizeChrome } from './NodeResizeChrome'
import { NodeSelectionChrome } from './NodeSelectionChrome'

/**
 * The common node: skin, icon, title and subtitle, handles, selection chrome.
 * It fills its own size (176×64 by default; `decision` is a 100×100 diamond)
 * and is resizable while selected. Colors reach the stylesheet as CSS
 * variables (`getNodeSkin`), not as repeated inline styles.
 */
function BaseNodeComponent({ id, type, data, selected }: NodeProps<FlowNode>): React.JSX.Element {
  const { nodeStyle, connecting } = useDiagramStyle()
  const kind = NODE_KINDS[type] ?? NODE_KINDS.element
  const pending = useDiagramStore((s) => s.connectFrom === id)
  const skin = getNodeSkin(nodeStyle, nodeColor(type, data.color), { pending })
  const icon = nodeIcon(type, data.icon)
  const diamond = kind.shape === 'diamond'

  return (
    <>
      <NodeResizeChrome type={type} selected={selected} />
      <div
        role="group"
        aria-label={`${kind.label} ${data.label}`.trim()}
        data-shape={kind.shape}
        style={skin.style}
        className={cn(
          skin.className,
          diamond && 'ar-node--diamond',
          connecting && 'ar-node--connecting'
        )}
      >
        {diamond && (
          // An SVG polygon: a clip-path would cut the border away from the diagonal edges.
          <svg aria-hidden className="ar-diamond" viewBox="0 0 100 100" preserveAspectRatio="none">
            <polygon points="50,1 99,50 50,99 1,50" />
          </svg>
        )}
        <div className="ar-node-body">
          <span className="ar-node-icon">
            <Icon name={icon} size={diamond ? 13 : 15} />
          </span>
          <span className="ar-node-text">
            <span className="ar-node-title">
              {wrapped(data.label || kind.label, diamond ? WRAP_CHARS.diamond : WRAP_CHARS.title)}
            </span>
            {data.subtitle && (
              <span className="ar-node-subtitle">
                {wrapped(data.subtitle, WRAP_CHARS.subtitle)}
              </span>
            )}
          </span>
        </div>
        <NodeHandles />
        {selected && <NodeSelectionChrome id={id} />}
      </div>
      <NodeLinkBadge link={data.link} />
    </>
  )
}

export const BaseNode = memo(BaseNodeComponent)
