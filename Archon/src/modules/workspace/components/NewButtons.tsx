import { Icon, type IconName } from '@/shared/components/icons'

export interface NewButtonsProps {
  onNewDiagram: () => void
  onNewDocument: () => void
  onNewFolder: () => void
}

interface Choice {
  /** Accessible name and tooltip. */
  label: string
  /** The short text shown on the button. */
  short: string
  icon: IconName
  run: () => void
}

/**
 * The sidebar's three "New" buttons in one row. In a sidebar narrower than ~248px
 * the icons go, so the labels never truncate.
 */
export function NewButtons({
  onNewDiagram,
  onNewDocument,
  onNewFolder
}: NewButtonsProps): React.JSX.Element {
  const choices: Choice[] = [
    { label: 'New diagram…', short: 'Diagram', icon: 'flow', run: onNewDiagram },
    { label: 'New document', short: 'Document', icon: 'file', run: onNewDocument },
    { label: 'New folder', short: 'Folder', icon: 'folder', run: onNewFolder }
  ]

  return (
    <div className="@container px-3 pb-3">
      <div className="flex gap-1">
        {choices.map((choice) => (
          <button
            key={choice.label}
            type="button"
            aria-label={choice.label}
            title={choice.label}
            onClick={choice.run}
            className="inline-flex h-[30px] min-w-0 flex-auto cursor-pointer items-center justify-center gap-1 rounded-sm bg-accent px-1.5 text-[11.5px] font-semibold text-on-accent transition-[filter] hover:brightness-110"
          >
            <Icon name={choice.icon} size={13} className="shrink-0 @max-[14rem]:hidden" />
            <span className="truncate">{choice.short}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
