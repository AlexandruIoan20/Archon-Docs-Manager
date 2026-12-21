import type { ArchonDiagram, ArchonDocument, FolderEntry, IndexedFile } from '@/core/types'

export const TREE: FolderEntry = {
  kind: 'folder',
  name: 'ws',
  relPath: '',
  children: [
    {
      kind: 'folder',
      name: 'Playbooks',
      relPath: 'Playbooks',
      children: [
        {
          kind: 'ardiag',
          name: 'Triage.ardiag',
          baseName: 'Triage',
          relPath: 'Playbooks/Triage.ardiag'
        },
        {
          kind: 'ardiag',
          name: 'Broken.ardiag',
          baseName: 'Broken',
          relPath: 'Playbooks/Broken.ardiag'
        }
      ]
    },
    { kind: 'ardoc', name: 'Runbook.ardoc', baseName: 'Runbook', relPath: 'Runbook.ardoc' }
  ]
}

const nodeData = (
  label: string,
  description: string,
  link: string | null = null
): Record<string, unknown> => ({ label, subtitle: '', description, tags: [], link })

/** The id of a document outside every export of the fixture: only the index knows it. */
export const OUTSIDE_ID = 'guide'

export const TRIAGE = {
  id: 'triage',
  title: 'Phishing triage',
  type: 'flowchart',
  engine: 'react-flow',
  tags: ['email'],
  data: {
    nodes: [
      {
        id: 'N1',
        type: 'trigger',
        position: { x: 0, y: 0 },
        data: nodeData('Alert', 'Mail gateway </script> report', OUTSIDE_ID)
      },
      {
        id: 'N2',
        type: 'decision',
        position: { x: 200, y: 0 },
        data: nodeData('Malicious?', 'Score >= 70')
      },
      {
        id: 'N3',
        type: 'action',
        position: { x: 400, y: 0 },
        data: nodeData('Isolate host', 'EDR isolation', 'runbook')
      }
    ],
    edges: [
      { id: 'E1', source: 'N1', target: 'N2', label: null },
      { id: 'E2', source: 'N2', target: 'N3', label: 'yes' }
    ],
    viewport: { x: 0, y: 0, zoom: 1 }
  }
} as unknown as ArchonDiagram

export const RUNBOOK = {
  id: 'runbook',
  title: 'Incident runbook',
  tags: ['ir'],
  linkedDiagrams: ['triage', 'deleted'],
  content: { type: 'doc', content: [] }
} as unknown as ArchonDocument

export const HOTSPOTS = [
  { id: 'N1', x: 24, y: 24, width: 176, height: 64 },
  { id: 'N2', x: 224, y: 24, width: 100, height: 100 },
  { id: 'N3', x: 424, y: 24, width: 176, height: 64 }
]

/** What the index answers for ids outside the export. */
export const resolveOutside = (ids: string[]): Promise<IndexedFile[]> =>
  Promise.resolve(
    ids.includes(OUTSIDE_ID)
      ? [
          {
            fileId: OUTSIDE_ID,
            relPath: 'Guides/Mail gateway.ardoc',
            kind: 'ardoc',
            title: 'Mail gateway guide',
            diagramType: null
          }
        ]
      : []
  )
