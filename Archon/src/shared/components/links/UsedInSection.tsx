import { SectionLabel, EmptyState } from '@/shared/components/ui'
import { useBacklinks } from '@/shared/hooks/useFileLinks'
import { openFileAt } from '@/shared/utils/open-file'
import { FileLinkRow } from './FileLinkRow'

/**
 * „Used in”: the diagram nodes and documents that link to the file at
 * `relPath`. A row opens its diagram on the node that links here.
 */
export function UsedInSection({ relPath }: { relPath: string }): React.JSX.Element {
  const backlinks = useBacklinks(relPath)
  return (
    <section aria-label="Used in">
      <SectionLabel>Used in</SectionLabel>
      {backlinks.length === 0 ? (
        <EmptyState className="text-left">Nothing links here yet.</EmptyState>
      ) : (
        <ul className="-mx-1.5 flex flex-col">
          {backlinks.map((link) => (
            <li key={`${link.fileId}:${link.nodeId ?? ''}`}>
              <FileLinkRow
                kind={link.kind}
                title={link.fileTitle || link.relPath}
                detail={
                  link.nodeId ? `${link.nodeId} · ${link.nodeLabel || 'Untitled'}` : link.relPath
                }
                onOpen={() => openFileAt(link, link.nodeId)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
