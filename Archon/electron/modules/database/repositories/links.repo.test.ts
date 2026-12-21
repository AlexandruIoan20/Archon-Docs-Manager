// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import type { ArchonDiagram } from '@/core/types'
import { diagramFileSchema } from '@/core/schemas/diagram.schema'
import { documentFileSchema } from '@/core/schemas/document.schema'
import { openDatabase, type SqliteDatabase } from '../db'
import { WORKSPACE_MIGRATIONS } from '../migrations/workspace'
import { createDiagramsRepo, type DiagramsRepo } from './diagrams.repo'
import { createDocumentsRepo } from './documents.repo'
import { createLinksRepo, type LinksRepo } from './links.repo'

const NOW = '2026-12-01T10:00:00.000Z'
const STAT = { mtimeMs: 1, size: 1 }

type NodeSeed = [id: string, label: string, link?: string]

const diagram = (id: string, title: string, nodes: NodeSeed[]): ArchonDiagram =>
  diagramFileSchema.parse({
    version: '1.0.0',
    id,
    title,
    type: 'c4-context',
    created: NOW,
    lastModified: NOW,
    data: {
      nodes: nodes.map(([nodeId, label, link]) => ({
        id: nodeId,
        type: 'c4-system',
        position: { x: 0, y: 0 },
        data: { label, link: link ?? null }
      }))
    }
  })

describe('links repository', () => {
  let db: SqliteDatabase
  let diagrams: DiagramsRepo
  let links: LinksRepo

  beforeEach(() => {
    db = openDatabase(':memory:', WORKSPACE_MIGRATIONS)
    diagrams = createDiagramsRepo(db)
    links = createLinksRepo(db)
    diagrams.upsert(
      'arch/context.ardiag',
      diagram('ctx', 'Context', [
        ['N1', 'Payment System', 'pay'],
        ['N2', 'Card Network', 'pay'],
        ['N3', 'Itself', 'ctx']
      ]),
      STAT
    )
    diagrams.upsert('arch/payment.ardiag', diagram('pay', 'Payment containers', []), STAT)
  })

  it('finds indexed files by id, once each, and skips the unknown ones', () => {
    const found = links.resolve(['pay', 'gone', 'pay', ''])
    expect(found).toEqual([
      {
        fileId: 'pay',
        relPath: 'arch/payment.ardiag',
        kind: 'ardiag',
        title: 'Payment containers',
        diagramType: 'c4-context'
      }
    ])
    expect(links.resolve([])).toEqual([])
  })

  it('lists the nodes linking to a file in node order, then the documents, never itself', () => {
    createDocumentsRepo(db).upsert(
      'docs/adr-1.ardoc',
      documentFileSchema.parse({
        version: '1.0.0',
        id: 'adr',
        title: 'ADR 1',
        created: NOW,
        lastModified: NOW,
        linkedDiagrams: ['pay']
      }),
      STAT
    )
    expect(links.backlinks('arch/payment.ardiag')).toEqual([
      expect.objectContaining({ fileId: 'ctx', nodeId: 'N1', nodeLabel: 'Payment System' }),
      expect.objectContaining({ fileId: 'ctx', nodeId: 'N2', nodeLabel: 'Card Network' }),
      {
        fileId: 'adr',
        relPath: 'docs/adr-1.ardoc',
        kind: 'ardoc',
        fileTitle: 'ADR 1',
        nodeId: null,
        nodeLabel: null
      }
    ])
    expect(links.backlinks('arch/context.ardiag')).toEqual([])
    expect(links.backlinks('nowhere.ardiag')).toEqual([])
  })

  it('follows the target when it moves, and forgets a link once it is removed', () => {
    diagrams.remove('arch/payment.ardiag')
    diagrams.upsert('moved/payment.ardiag', diagram('pay', 'Payment containers', []), STAT)
    expect(links.backlinks('moved/payment.ardiag')).toHaveLength(2)

    diagrams.upsert(
      'arch/context.ardiag',
      diagram('ctx', 'Context', [['N1', 'Payment System']]),
      STAT
    )
    expect(links.backlinks('moved/payment.ardiag')).toEqual([])
    diagrams.remove('arch/context.ardiag')
    expect(db.prepare('SELECT COUNT(*) FROM node_links').pluck().get()).toBe(0)
  })
})
