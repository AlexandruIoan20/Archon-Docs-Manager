import { useRef, useState } from 'react'
import type { Backlink } from '@/core/types'
import { Icon } from '@/shared/components/icons'
import { Menu, MenuItem } from '@/shared/components/ui'
import { useBacklinks } from '@/shared/hooks/useFileLinks'
import { openFileAt } from '@/shared/utils/open-file'

const PILL =
  'absolute top-3 left-3 z-10 flex h-7 max-w-[min(420px,calc(100%-24px))] cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2 text-[12px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'

const nodeName = (link: Backlink): string => link.nodeLabel || link.nodeId || ''

const goUp = (link: Backlink): void => openFileAt(link, link.nodeId)

/**
 * „↑ Context › Payment System”: back up to the node this diagram is the
 * zoomed-in view of. With several such nodes, a menu lists them.
 */
export function UpLinks({ relPath }: { relPath: string }): React.JSX.Element | null {
  const parents = useBacklinks(relPath).filter((link) => link.nodeId !== null)
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  if (parents.length === 0) return null

  if (parents.length === 1) {
    const [parent] = parents
    return (
      <button
        type="button"
        className={PILL}
        title={`Up to ${parent.relPath}`}
        aria-label={`Up to ${parent.fileTitle || parent.relPath}, ${nodeName(parent)}`}
        onClick={() => goUp(parent)}
      >
        <Icon name="chevD" size={12} className="shrink-0 rotate-180" />
        <span className="truncate">{parent.fileTitle || parent.relPath}</span>
        <span className="text-fg-subtle">›</span>
        <span className="truncate text-fg">{nodeName(parent)}</span>
      </button>
    )
  }

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={PILL}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="chevD" size={12} className="shrink-0 rotate-180" />
        <span className="truncate">Used in {parents.length} diagrams</span>
        <Icon name="chevD" size={11} className="shrink-0" />
      </button>
      <Menu open={open} onClose={() => setOpen(false)} anchor={anchor} aria-label="Go up to">
        {parents.map((parent) => (
          <MenuItem
            key={`${parent.fileId}:${parent.nodeId}`}
            icon="flow"
            suffix={parent.nodeId}
            onSelect={() => goUp(parent)}
          >
            {`${parent.fileTitle || parent.relPath} › ${nodeName(parent)}`}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
