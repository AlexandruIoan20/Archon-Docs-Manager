import { useMemo, type ReactNode } from 'react'
import { useIndexedFiles } from '@/shared/hooks/useFileLinks'
import { useDiagramStore } from '../store/DiagramStoreProvider'
import { linkKey, NodeLinksContext, type NodeLinks } from './node-links'

/** Resolves the links of the diagram's nodes once, for their badges and double-clicks. */
export function NodeLinksProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const key = useDiagramStore((s) => linkKey(s.nodes))
  const ids = useMemo(() => (key ? key.split('\n') : []), [key])
  const { files, ready } = useIndexedFiles(ids)
  const value = useMemo<NodeLinks>(() => ({ files, ready, interactive: true }), [files, ready])
  return <NodeLinksContext value={value}>{children}</NodeLinksContext>
}
