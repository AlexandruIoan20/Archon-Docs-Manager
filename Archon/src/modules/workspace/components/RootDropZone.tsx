import { Icon } from '@/shared/components/icons'
import { cn } from '@/shared/utils/cn'
import type { DropZoneProps } from '../hooks/useTreeDrag'

export interface RootDropZoneProps extends DropZoneProps {
  rootName: string
  /** A drop now would land in the root. */
  active: boolean
}

/**
 * Takes the place of the New buttons while a tree entry is dragged, at the same
 * size: dropping here takes it out of its folders, into the workspace root.
 */
export function RootDropZone({ rootName, active, ...zone }: RootDropZoneProps): React.JSX.Element {
  return (
    <div className="px-3 pb-3">
      <div
        {...zone}
        data-testid="root-drop-zone"
        className={cn(
          'flex h-[30px] items-center justify-center gap-1.5 rounded-sm border border-dashed px-2 text-[11.5px] font-semibold',
          active ? 'border-accent bg-accent-soft text-accent-fg' : 'border-border text-fg-muted'
        )}
      >
        <Icon name="folder" size={13} className="shrink-0" />
        <span className="truncate">Drop into {rootName}/</span>
      </div>
    </div>
  )
}
