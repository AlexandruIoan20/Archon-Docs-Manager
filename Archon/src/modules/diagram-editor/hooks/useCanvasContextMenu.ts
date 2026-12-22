import type { MouseEvent as ReactMouseEvent } from 'react'
import { useReactFlow } from '@xyflow/react'
import { useUiStore } from '@/store'
import { useContextMenu, type ContextMenuControls } from '@/shared/components/ui'
import { usePlatform } from '@/shared/hooks/usePlatform'
import { copyText } from '@/shared/utils/copy-text'
import { shortcutLabel } from '@/shared/utils/platform'
import { isSequenceSeparator } from '../constants/node-kinds'
import { followLink, pickLinkTarget, tabPath, useNodeLinks } from '../links/node-links'
import { zoomInPlan } from '../links/zoom-in'
import { useDiagramStoreApi } from '../store/DiagramStoreProvider'
import { placeableKinds } from '../constants/tools'
import { canvasMenuItems, nodeMenuItems, type NodeLinkActions } from '../utils/canvas-menu-items'
import type { FlowNode } from '../utils/graph-mapping'
import { useDeleteSelection } from './useDeleteSelection'
import { useLayoutCommands } from './useLayoutCommands'
import { useNodeClipboard } from './useNodeClipboard'
import { useZoomIn } from './useZoomIn'

export interface CanvasContextMenu {
  onPaneContextMenu: (event: ReactMouseEvent | MouseEvent) => void
  onNodeContextMenu: (event: ReactMouseEvent, node: FlowNode) => void
  element: ContextMenuControls['element']
}

/** Right click on the canvas (add here, paste, fit, zoom) and on nodes (link, copy, type, delete). */
export function useCanvasContextMenu(tabId: string): CanvasContextMenu {
  const store = useDiagramStoreApi()
  const { screenToFlowPosition, fitView, zoomTo, getViewport } = useReactFlow()
  const menu = useContextMenu()
  const platform = usePlatform()
  const clipboard = useNodeClipboard(store)
  const remove = useDeleteSelection(store)
  const layout = useLayoutCommands(store)
  const links = useNodeLinks()
  const zoomIn = useZoomIn(store, tabId)
  const keys = (id: Parameters<typeof shortcutLabel>[1]): string => shortcutLabel(platform, id)

  const onPaneContextMenu = (event: ReactMouseEvent | MouseEvent): void => {
    const at = screenToFlowPosition({ x: event.clientX, y: event.clientY })
    menu.open(
      event,
      canvasMenuItems({
        kinds: placeableKinds(store.getState().meta.type),
        addNode: (type) => {
          store.getState().addNode(type, at)
          useUiStore.getState().notify('Node added')
        },
        paste: () => void clipboard.paste(at),
        arrange: layout.arrange,
        size: layout.size,
        fitView: () => void fitView({ padding: 0.12, duration: 200 }),
        resetZoom: () => {
          void zoomTo(1).then(() => store.getState().setViewport(getViewport(), true))
        },
        keys
      }),
      'Canvas'
    )
  }

  const linkActions = (node: FlowNode): NodeLinkActions | undefined => {
    if (isSequenceSeparator(node.type)) return undefined
    const { link } = node.data
    const setLink = (fileId: string | null): void =>
      store.getState().updateNodeData(node.id, { link: fileId }, { commit: true })
    const plan = link ? null : zoomInPlan(node)
    return {
      open: link ? () => void followLink(links, link) : undefined,
      pick: () =>
        pickLinkTarget(tabPath(tabId), (fileId, title) => {
          setLink(fileId)
          useUiStore.getState().notify(`Linked to ${title}`)
        }),
      remove: link ? () => setLink(null) : undefined,
      zoomIn: plan ? { label: plan.action, run: () => void zoomIn(node.id) } : undefined
    }
  }

  const onNodeContextMenu = (event: ReactMouseEvent, node: FlowNode): void => {
    // The menu acts on the selection: a node outside it becomes the selection.
    if (!node.selected) store.getState().selectNodes([node.id])
    menu.open(
      event,
      nodeMenuItems(node, {
        link: linkActions(node),
        duplicate: clipboard.duplicate,
        copy: () => void clipboard.copy(),
        copyId: (id) => void copyText(id, 'Node id copied'),
        changeType: (id, type) => store.getState().changeNodeType(id, type),
        align:
          store.getState().nodes.filter((n) => n.selected).length > 1 ? layout.align : undefined,
        size: layout.size,
        remove,
        keys
      }),
      `Node ${node.id}`
    )
  }

  return { onPaneContextMenu, onNodeContextMenu, element: menu.element }
}
