import type { DiagramNodeType } from '@/core/types'
import type { ShortcutId } from '@/core/constants/shortcuts'
import type { ContextMenuEntry } from '@/shared/components/ui'
import {
  ALIGN_COMMANDS,
  ARRANGE_COMMANDS,
  SIZE_COMMANDS,
  type LayoutCommand,
  type SizeMode
} from '../constants/layout-commands'
import { isC4, isSequenceSeparator, NODE_KINDS } from '../constants/node-kinds'
import { C4_KINDS, PLACEABLE_KINDS, type PlaceableKind } from '../constants/tools'
import type { AlignMode } from './align'
import type { LayoutDirection } from './auto-layout'
import type { FlowNode } from './graph-mapping'
import { isFreeForm } from './node-factory'

/** A submenu running one of `commands`. */
function commandMenu<T>(
  label: string,
  icon: LayoutCommand<T>['icon'],
  commands: readonly LayoutCommand<T>[],
  run: (value: T) => void,
  keys: (id: ShortcutId) => string
): ContextMenuEntry {
  return {
    type: 'submenu',
    label,
    icon,
    items: commands.map((command) => ({
      label: command.label,
      icon: command.icon,
      suffix: command.shortcut ? keys(command.shortcut) : undefined,
      onSelect: () => run(command.value)
    }))
  }
}

export interface CanvasMenuActions {
  /** What can be added here: the SOAR nodes, or C4 elements in a C4 diagram. */
  kinds: readonly PlaceableKind[]
  addNode: (type: DiagramNodeType) => void
  paste: () => void
  arrange: (direction: LayoutDirection) => void
  /** Shrink to fit / to largest, on the whole diagram (or the selection). */
  size: (mode: SizeMode) => void
  fitView: () => void
  resetZoom: () => void
  /** A registry shortcut as shown (`⌘V`, `Ctrl+V`). */
  keys: (id: ShortcutId) => string
}

/** Right click on the empty canvas: add a node there, paste, arrange, size, fit, reset zoom. */
export function canvasMenuItems(actions: CanvasMenuActions): ContextMenuEntry[] {
  return [
    ...actions.kinds.map((type): ContextMenuEntry => ({
      label: `Add ${NODE_KINDS[type].label} here`,
      icon: NODE_KINDS[type].defaultIcon,
      onSelect: () => actions.addNode(type)
    })),
    { type: 'separator' },
    { label: 'Paste', suffix: actions.keys('diagram.paste'), onSelect: actions.paste },
    { type: 'separator' },
    commandMenu('Arrange', 'hierarchy', ARRANGE_COMMANDS, actions.arrange, actions.keys),
    commandMenu('Size', 'shrink', SIZE_COMMANDS, actions.size, actions.keys),
    { label: 'Fit view', onSelect: actions.fitView },
    { label: 'Reset zoom', onSelect: actions.resetZoom }
  ]
}

/** What the menu offers about a node's link (plan 25); absent for sequence separators. */
export interface NodeLinkActions {
  /** Set when the node links to a file. */
  open?: () => void
  /** Pick the file; „Change link…” once there is one. */
  pick: () => void
  remove?: () => void
  /** A C4 system or container without a link: create its next level. */
  zoomIn?: { label: string; run: () => void }
}

export interface NodeMenuActions {
  link?: NodeLinkActions
  duplicate: () => void
  copy: () => void
  copyId: (id: string) => void
  changeType: (id: string, type: DiagramNodeType) => void
  /** Offered when two or more nodes are selected. */
  align?: (mode: AlignMode) => void
  /** Shrink to fit / to largest, on the selection. */
  size: (mode: SizeMode) => void
  remove: () => void
  keys: (id: ShortcutId) => string
}

/** Types a SOAR node can turn into. */
const NODE_TYPES: readonly DiagramNodeType[] = [...PLACEABLE_KINDS, 'element']
/** Types a C4 element can turn into (a boundary frames, it does not turn). */
const C4_TYPES: readonly DiagramNodeType[] = C4_KINDS.filter((kind) => kind !== 'c4-boundary')

function convertibleTypes(type: DiagramNodeType | undefined): readonly DiagramNodeType[] {
  // Separators differ in shape and size: neither turns into the other, nor into a node.
  if (isFreeForm(type) || type === 'c4-boundary' || isSequenceSeparator(type)) return []
  return isC4(type) ? C4_TYPES : NODE_TYPES
}

/** Nodes sized by their layout, not their text: no Size ▸ for them. */
const sizedByText = (type: DiagramNodeType | undefined): boolean =>
  type !== 'c4-boundary' && !isSequenceSeparator(type)

function linkItems(link: NodeLinkActions | undefined): ContextMenuEntry[] {
  if (!link) return []
  const items: ContextMenuEntry[] = []
  if (link.open) items.push({ label: 'Open linked file', icon: 'link', onSelect: link.open })
  if (link.zoomIn) {
    items.push({ label: link.zoomIn.label, icon: 'zoomLevels', onSelect: link.zoomIn.run })
  }
  items.push({ label: link.open ? 'Change link…' : 'Link to file…', onSelect: link.pick })
  if (link.remove) items.push({ label: 'Remove link', onSelect: link.remove })
  return [...items, { type: 'separator' }]
}

/** Right click on a node: link ▸, duplicate, copy, copy id, change type ▸, align ▸, size ▸, delete. */
export function nodeMenuItems(node: FlowNode, actions: NodeMenuActions): ContextMenuEntry[] {
  const types = convertibleTypes(node.type)
  const changeType: ContextMenuEntry[] =
    types.length === 0
      ? []
      : [
          {
            type: 'submenu',
            label: 'Change type',
            items: types.map((type) => ({
              label: NODE_KINDS[type].label,
              icon: NODE_KINDS[type].defaultIcon,
              disabled: type === node.type,
              onSelect: () => actions.changeType(node.id, type)
            }))
          }
        ]
  return [
    ...linkItems(actions.link),
    { label: 'Duplicate', suffix: actions.keys('diagram.duplicate'), onSelect: actions.duplicate },
    { label: 'Copy', suffix: actions.keys('diagram.copy'), onSelect: actions.copy },
    { label: 'Copy id', suffix: node.id, onSelect: () => actions.copyId(node.id) },
    ...changeType,
    ...(actions.align
      ? [commandMenu('Align', 'alignLeft', ALIGN_COMMANDS, actions.align, actions.keys)]
      : []),
    ...(sizedByText(node.type)
      ? [commandMenu('Size', 'shrink', SIZE_COMMANDS, actions.size, actions.keys)]
      : []),
    { type: 'separator' },
    {
      label: 'Delete',
      icon: 'trash',
      danger: true,
      suffix: actions.keys('diagram.delete'),
      onSelect: actions.remove
    }
  ]
}
