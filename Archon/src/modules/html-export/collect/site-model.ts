import type { NodeHotspot } from '@/core/types'

/**
 * Everything the viewer page shows (plan 24), as JSON inside the page.
 * Paths are workspace-relative, `/`-separated: the same `relPath` as the app.
 */
export interface SiteModel {
  /** Format of this object, for viewers that read older exports. */
  version: 1
  workspace: string
  /** The exported folder; `''` is the whole workspace. */
  scope: string
  exportedAt: string
  tree: SiteFolder
  files: Record<string, SiteFile>
}

export interface SiteFolder {
  kind: 'folder'
  name: string
  path: string
  children: SiteEntry[]
}

export interface SiteLeaf {
  kind: 'ardiag' | 'ardoc'
  name: string
  path: string
}

export type SiteEntry = SiteFolder | SiteLeaf

export interface SiteNode {
  id: string
  type: string
  label: string
  subtitle: string
  description: string
  tags: string[]
}

export interface SiteEdge {
  source: string
  target: string
  label: string | null
}

export interface SiteDiagram {
  kind: 'diagram'
  title: string
  diagramType: string
  engine: 'react-flow' | 'mermaid'
  tags: string[]
  /** The SVG; gzip + base64 when `compressed`. `null` for an empty diagram. */
  svg: string | null
  compressed: boolean
  width: number
  height: number
  hotspots: NodeHotspot[]
  nodes: SiteNode[]
  edges: SiteEdge[]
}

export interface SiteDocument {
  kind: 'document'
  title: string
  tags: string[]
  /** Sanitized body HTML (`documentToHtml`). */
  html: string
}

export interface SiteFailure {
  kind: 'failed'
  title: string
  message: string
}

export type SiteFile = SiteDiagram | SiteDocument | SiteFailure
