import { Icon } from '@/shared/components/icons'
import { cn } from '@/shared/utils/cn'
import { followLink, linkTarget, useNodeLinks } from '../../links/node-links'

/**
 * The corner badge of a node that links to a file: a click opens the file.
 * Red when the file is gone. Exported images keep it, as a sign of the link.
 */
export function NodeLinkBadge({ link }: { link: string | null }): React.JSX.Element | null {
  const links = useNodeLinks()
  if (!link) return null
  const { target, broken } = linkTarget(links, link)
  const label = broken
    ? 'Linked file not found'
    : target
      ? `Open ${target.title || target.relPath}`
      : 'Linked file'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      tabIndex={links.interactive ? undefined : -1}
      className={cn('ar-node-link nodrag nopan', broken && 'ar-node-link--broken')}
      onClick={(event) => {
        event.stopPropagation()
        followLink(links, link)
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <Icon name={broken ? 'alert' : 'link'} size={11} strokeWidth={2} />
    </button>
  )
}
