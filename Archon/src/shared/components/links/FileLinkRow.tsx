import type { FileKind } from '@/core/types'
import { Icon } from '@/shared/components/icons'
import { TruncatedText } from '@/shared/components/ui'
import { cn } from '@/shared/utils/cn'

export interface FileLinkRowProps {
  kind: FileKind
  title: string
  /** The second line: a node's label, or the file's path. */
  detail?: string
  onOpen: () => void
  className?: string
}

/** One linked file, as a row that opens it: icon, title, a muted second line. */
export function FileLinkRow({
  kind,
  title,
  detail,
  onOpen,
  className
}: FileLinkRowProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm px-1.5 py-1 text-left',
        'transition-colors hover:bg-surface-2 focus-visible:bg-surface-2',
        className
      )}
    >
      <Icon
        name={kind === 'ardiag' ? 'flow' : 'file'}
        size={13}
        className="shrink-0 text-fg-subtle"
      />
      <span className="flex min-w-0 flex-col">
        <TruncatedText className="text-[12px] text-fg">{title}</TruncatedText>
        {detail && (
          <TruncatedText className="font-mono text-[10.5px] text-fg-subtle">{detail}</TruncatedText>
        )}
      </span>
    </button>
  )
}
