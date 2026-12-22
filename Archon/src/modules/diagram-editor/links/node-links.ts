import { createContext, useContext } from 'react'
import type { IndexedFile } from '@/core/types'
import { openSearchPalette, useEditorStore, useUiStore } from '@/store'
import { openFileAt } from '@/shared/utils/open-file'
import type { FlowNode } from '../utils/graph-mapping'

/** The files the diagram's nodes link to (plan 25), resolved through the index. */
export interface NodeLinks {
  /** By file id. */
  files: ReadonlyMap<string, IndexedFile>
  /** The index answered: a link missing from `files` is broken. */
  ready: boolean
  /** Off on the export canvas, where badges are drawn but not clicked. */
  interactive: boolean
}

const STATIC_LINKS: NodeLinks = { files: new Map(), ready: false, interactive: false }

export const NodeLinksContext = createContext<NodeLinks>(STATIC_LINKS)

export const useNodeLinks = (): NodeLinks => useContext(NodeLinksContext)

/** The diagram's link ids as one string, so a selector result stays equal while they do. */
export function linkKey(nodes: readonly FlowNode[]): string {
  const ids = nodes.map((node) => node.data.link).filter((id): id is string => Boolean(id))
  return [...new Set(ids)].sort().join('\n')
}

export interface LinkTarget {
  target: IndexedFile | null
  /** The index answered and does not know the file: deleted, or not indexed yet. */
  broken: boolean
}

export function linkTarget(
  links: Pick<NodeLinks, 'files' | 'ready'>,
  link: string | null
): LinkTarget {
  if (!link) return { target: null, broken: false }
  const target = links.files.get(link) ?? null
  return { target, broken: links.ready && target === null }
}

/** Opens what the node links to; a broken link says so. Returns whether there was a link. */
export function followLink(links: NodeLinks, link: string | null): boolean {
  if (!link || !links.interactive) return false
  const { target, broken } = linkTarget(links, link)
  if (target) openFileAt(target)
  else if (broken) {
    useUiStore
      .getState()
      .notify('The linked file was not found. It may have been deleted.', 'error')
  }
  return true
}

/** The path of the tab's file, to keep a diagram from linking to itself. */
export const tabPath = (tabId: string): string | null =>
  useEditorStore.getState().tabs.find((tab) => tab.id === tabId)?.relPath ?? null

/** Picks a diagram or document in the palette; `onPick` gets its id and title. */
export function pickLinkTarget(
  ownPath: string | null,
  onPick: (fileId: string, title: string) => void
): void {
  openSearchPalette({
    placeholder: 'Link to a diagram or document…',
    onPick: (result) => {
      if (result.relPath === ownPath) {
        useUiStore.getState().notify('A node cannot link to its own diagram', 'error')
        return
      }
      onPick(result.fileId, result.fileTitle || result.relPath)
    }
  })
}
