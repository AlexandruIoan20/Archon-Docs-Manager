import type { ArchonDiagram, ArchonDocument, FolderEntry } from '@/core/types'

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

const nodeData = (label: string, description: string): Record<string, unknown> => ({
  label,
  subtitle: '',
  description,
  tags: []
})

export const TRIAGE = {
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
        data: nodeData('Alert', 'Mail gateway </script> report')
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
        data: nodeData('Isolate host', 'EDR isolation')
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
  title: 'Incident runbook',
  tags: ['ir'],
  content: { type: 'doc', content: [] }
} as unknown as ArchonDocument

export const HOTSPOTS = [
  { id: 'N1', x: 24, y: 24, width: 176, height: 64 },
  { id: 'N2', x: 224, y: 24, width: 100, height: 100 },
  { id: 'N3', x: 424, y: 24, width: 176, height: 64 }
]
