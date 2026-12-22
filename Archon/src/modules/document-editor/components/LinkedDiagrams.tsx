import { FileLinkRow } from '@/shared/components/links'
import { EmptyState, IconButton } from '@/shared/components/ui'
import { useIndexedFiles } from '@/shared/hooks/useFileLinks'
import { cn } from '@/shared/utils/cn'
import { openFileAt } from '@/shared/utils/open-file'

export interface LinkedDiagramsProps {
  ids: readonly string[]
  onUnlink: (id: string) => void
}

/** The document's linked diagrams by title, each opening its diagram; a missing one says so. */
export function LinkedDiagrams({ ids, onUnlink }: LinkedDiagramsProps): React.JSX.Element {
  const { files, ready } = useIndexedFiles(ids)
  if (ids.length === 0)
    return <EmptyState className="text-left">No linked diagrams yet.</EmptyState>

  return (
    <ul className="-mx-1.5 flex flex-col">
      {ids.map((id) => {
        const target = files.get(id)
        const name = target ? target.title || target.relPath : id
        return (
          <li key={id} className="flex items-center gap-1">
            {target ? (
              <FileLinkRow
                kind="ardiag"
                title={name}
                detail={target.relPath}
                onOpen={() => openFileAt(target)}
              />
            ) : (
              <span
                title={id}
                className={cn(
                  'min-w-0 flex-1 truncate px-1.5 py-1 font-mono text-[11px]',
                  ready ? 'text-danger' : 'text-fg-muted'
                )}
              >
                {ready ? `Not found · ${id}` : id}
              </span>
            )}
            <IconButton
              icon="close"
              size="xs"
              label={`Unlink ${name}`}
              onClick={() => onUnlink(id)}
            />
          </li>
        )
      })}
    </ul>
  )
}
