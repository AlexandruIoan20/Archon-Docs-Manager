import { useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/core/constants/app.constants'
import { ipcClient } from '@/core/ipc/ipc-client'
import { parentPath } from '@/core/utils/rel-path'
import { useUiStore, useWorkspaceStore } from '@/store'
import { openFileAt } from '@/shared/utils/open-file'
import { tabPath } from '../links/node-links'
import { buildZoomInGraph, zoomInPlan } from '../links/zoom-in'
import type { DiagramStoreApi } from '../store/diagram.store'
import { diagramQueryKey } from './useDiagram'

/**
 * C4 zoom in (plan 25): creates the container diagram of a system (or the
 * component diagram of a container) next to this one, links the node to it,
 * and opens it on its first element.
 */
export function useZoomIn(
  store: DiagramStoreApi,
  tabId: string
): (nodeId: string) => Promise<void> {
  const queryClient = useQueryClient()

  return async (nodeId) => {
    const { notify } = useUiStore.getState()
    const state = store.getState()
    const node = state.nodes.find((n) => n.id === nodeId)
    const plan = node ? zoomInPlan(node) : null
    const own = tabPath(tabId)
    if (!node || !plan || own === null) return
    const folder = parentPath(own)
    try {
      const graph = buildZoomInGraph(node, plan, state.nodes, state.edges)
      const created = await ipcClient.fs.createDiagram(folder, {
        type: plan.type,
        title: plan.title,
        ...graph
      })
      // Read once into the cache the new tab reads from: the id is what the link keeps.
      const diagram = await queryClient.fetchQuery({
        queryKey: diagramQueryKey(created.relPath),
        queryFn: () => ipcClient.fs.readDiagram(created.relPath),
        staleTime: Infinity
      })
      store.getState().updateNodeData(nodeId, { link: diagram.id }, { commit: true })

      const workspace = useWorkspaceStore.getState()
      if (folder) workspace.setExpanded(folder, true)
      if (workspace.current) {
        void queryClient.invalidateQueries({
          queryKey: [...QUERY_KEYS.workspaceTree, workspace.current.id]
        })
      }
      openFileAt({ relPath: created.relPath, kind: 'ardiag' }, 'N2')
      notify(`Created ${created.name}, linked from ${node.data.label || node.id}`)
    } catch (error) {
      notify((error as Error).message, 'error')
    }
  }
}
