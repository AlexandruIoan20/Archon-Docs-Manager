// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { copyEntry, copyName } from './copy'

const appFile = (id: string, title: string): string =>
  JSON.stringify({
    version: 1,
    id,
    title,
    created: '2020-01-01T00:00:00.000Z',
    lastModified: '2020-01-01T00:00:00.000Z',
    extra: { kept: true }
  })

const readJson = (path: string): Record<string, unknown> =>
  JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>

describe('copy', () => {
  let root: string
  const now = new Date('2026-12-22T10:00:00.000Z')

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'ar-copy-')))
    mkdirSync(join(root, 'Playbooks', 'Phishing'), { recursive: true })
    mkdirSync(join(root, 'Runbooks'))
    writeFileSync(join(root, 'policy.ardoc'), appFile('doc-1', 'Policy'))
    writeFileSync(join(root, 'Playbooks', 'triage.ardiag'), appFile('diag-1', 'Triage'))
    writeFileSync(join(root, 'Playbooks', 'Phishing', 'mail.ardoc'), appFile('doc-2', 'Mail'))
    writeFileSync(join(root, 'Playbooks', 'notes.md'), '# notes')
    writeFileSync(join(root, 'Playbooks', '.policy.ardoc.ab12.tmp'), 'half')
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  describe('copyName', () => {
    it('keeps a free name and adds " copy", " copy 2", … to a taken one', async () => {
      expect(await copyName(join(root, 'Runbooks'), 'policy.ardoc', false)).toBe('policy.ardoc')
      expect(await copyName(root, 'policy.ardoc', false)).toBe('policy copy.ardoc')
      writeFileSync(join(root, 'policy copy.ardoc'), '{}')
      expect(await copyName(root, 'policy.ardoc', false)).toBe('policy copy 2.ardoc')
      // Copying the copy does not give "policy copy copy".
      expect(await copyName(root, 'policy copy.ardoc', false)).toBe('policy copy 2.ardoc')
      expect(await copyName(root, 'Playbooks', true)).toBe('Playbooks copy')
    })
  })

  describe('copyEntry', () => {
    it('copies a file with a new id and creation time, keeping the rest', async () => {
      expect(await copyEntry(root, 'policy.ardoc', 'Runbooks', now)).toEqual({
        relPath: 'Runbooks/policy.ardoc',
        name: 'policy.ardoc'
      })
      const copy = readJson(join(root, 'Runbooks', 'policy.ardoc'))
      expect(copy.id).not.toBe('doc-1')
      expect(copy).toMatchObject({
        title: 'Policy',
        created: now.toISOString(),
        lastModified: now.toISOString(),
        extra: { kept: true }
      })
      expect(readJson(join(root, 'policy.ardoc')).id).toBe('doc-1')
    })

    it('duplicates in the same folder under a copy name', async () => {
      expect((await copyEntry(root, 'policy.ardoc', '', now)).relPath).toBe('policy copy.ardoc')
      expect((await copyEntry(root, 'policy.ardoc', '', now)).relPath).toBe('policy copy 2.ardoc')
    })

    it('copies a folder recursively, with new ids and without dot files or symlinks', async () => {
      symlinkSync(join(root, 'policy.ardoc'), join(root, 'Playbooks', 'link.ardoc'))
      expect((await copyEntry(root, 'Playbooks', 'Runbooks', now)).relPath).toBe(
        'Runbooks/Playbooks'
      )
      const copy = join(root, 'Runbooks', 'Playbooks')
      expect(readdirSync(copy).sort()).toEqual(['Phishing', 'notes.md', 'triage.ardiag'])
      expect(readJson(join(copy, 'triage.ardiag')).id).not.toBe('diag-1')
      expect(readJson(join(copy, 'Phishing', 'mail.ardoc')).id).not.toBe('doc-2')
      expect(readFileSync(join(copy, 'notes.md'), 'utf8')).toBe('# notes')
    })

    it('duplicates a folder next to itself', async () => {
      expect((await copyEntry(root, 'Playbooks', '', now)).relPath).toBe('Playbooks copy')
      expect(existsSync(join(root, 'Playbooks copy', 'Phishing', 'mail.ardoc'))).toBe(true)
    })

    it('copies a broken file as it is', async () => {
      writeFileSync(join(root, 'broken.ardoc'), 'not json')
      await copyEntry(root, 'broken.ardoc', 'Runbooks', now)
      expect(readFileSync(join(root, 'Runbooks', 'broken.ardoc'), 'utf8')).toBe('not json')
    })

    it('refuses to copy a folder into itself or a descendant', async () => {
      await expect(copyEntry(root, 'Playbooks', 'Playbooks')).rejects.toMatchObject({
        code: 'INVALID_MOVE'
      })
      await expect(copyEntry(root, 'Playbooks', 'Playbooks/Phishing')).rejects.toMatchObject({
        code: 'INVALID_MOVE'
      })
      expect(readdirSync(join(root, 'Playbooks', 'Phishing'))).toEqual(['mail.ardoc'])
    })

    it('refuses missing entries and targets, and files the app does not own', async () => {
      await expect(copyEntry(root, 'missing.ardoc', '')).rejects.toMatchObject({
        code: 'NOT_FOUND'
      })
      await expect(copyEntry(root, 'policy.ardoc', 'Nowhere')).rejects.toMatchObject({
        code: 'NOT_FOUND'
      })
      await expect(copyEntry(root, 'Playbooks/notes.md', '')).rejects.toMatchObject({
        code: 'INVALID_ARGUMENT'
      })
      await expect(copyEntry(root, '', 'Runbooks')).rejects.toMatchObject({
        code: 'INVALID_ARGUMENT'
      })
    })
  })
})
