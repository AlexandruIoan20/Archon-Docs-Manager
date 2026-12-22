import { describe, expect, it } from 'vitest'
import type { TreeRow } from '../flatten-tree'
import { folderOf, transferProblem } from '../transfer-rules'

const folder = { relPath: 'Playbooks', isFolder: true }
const file = { relPath: 'Playbooks/triage.ardiag', isFolder: false }

describe('transfer rules', () => {
  it('lands in a folder row itself, or in the folder of a file row', () => {
    const folderRow = {
      type: 'folder',
      entry: { kind: 'folder', name: 'Phishing', relPath: 'Playbooks/Phishing', children: [] }
    } as unknown as TreeRow
    const fileRow = {
      type: 'file',
      entry: { kind: 'ardoc', name: 'a.ardoc', baseName: 'a', relPath: 'Playbooks/a.ardoc' }
    } as unknown as TreeRow
    const topFile = {
      type: 'file',
      entry: { kind: 'ardoc', name: 'b.ardoc', baseName: 'b', relPath: 'b.ardoc' }
    } as unknown as TreeRow
    expect(folderOf(folderRow)).toBe('Playbooks/Phishing')
    expect(folderOf(fileRow)).toBe('Playbooks')
    expect(folderOf(topFile)).toBe('')
  })

  it('allows moving to another folder or the root', () => {
    expect(transferProblem(file, 'Runbooks', 'move')).toBeNull()
    expect(transferProblem(file, '', 'move')).toBeNull()
    expect(transferProblem(folder, 'Runbooks', 'move')).toBeNull()
  })

  it('refuses a move into the folder the entry is already in', () => {
    expect(transferProblem(file, 'Playbooks', 'move')).toBe('already-there')
    expect(transferProblem(folder, '', 'move')).toBe('already-there')
  })

  it('allows a copy into its own folder: a duplicate', () => {
    expect(transferProblem(file, 'Playbooks', 'copy')).toBeNull()
    expect(transferProblem(folder, '', 'copy')).toBeNull()
  })

  it('refuses a folder into itself or below it, whatever the mode', () => {
    for (const mode of ['move', 'copy'] as const) {
      expect(transferProblem(folder, 'Playbooks', mode)).toBe('into-itself')
      expect(transferProblem(folder, 'Playbooks/Phishing', mode)).toBe('into-itself')
    }
    // A sibling whose name starts the same is not inside.
    expect(transferProblem(folder, 'Playbooks-old', 'move')).toBeNull()
  })
})
