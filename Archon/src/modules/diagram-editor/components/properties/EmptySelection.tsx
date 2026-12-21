import { UsedInSection } from '@/shared/components/links'
import { EmptyState } from '@/shared/components/ui'

/** No selection: how to start, and what links to this diagram. */
export function EmptySelection({ relPath }: { relPath: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <EmptyState className="px-1 py-3">
        Nothing selected.
        <br />
        Pick a node on the canvas, or use the Add Node tool to place one.
      </EmptyState>
      <UsedInSection relPath={relPath} />
    </div>
  )
}
