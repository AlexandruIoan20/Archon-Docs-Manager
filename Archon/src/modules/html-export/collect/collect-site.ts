import type {
  ArchonDiagram,
  ArchonDocument,
  FileEntry,
  FolderEntry,
  HtmlExportRenderers,
  IndexedFile,
  TreeEntry
} from '@/core/types'
import { gzipBase64 } from './compress'
import { SiteLinks } from './site-links'
import type {
  SiteDiagram,
  SiteDocument,
  SiteEntry,
  SiteFile,
  SiteFolder,
  SiteModel,
  SiteNode
} from './site-model'

export interface CollectDeps {
  readTree: () => Promise<FolderEntry>
  readDiagram: (relPath: string) => Promise<ArchonDiagram>
  readDocument: (relPath: string) => Promise<ArchonDocument>
  renderers: Pick<HtmlExportRenderers, 'diagram' | 'document'>
  /** Titles of linked files outside the export, from the index. */
  resolveFiles?: (fileIds: string[]) => Promise<IndexedFile[]>
  /** Off in tests, where streams are not needed to check the model. */
  compress?: (text: string) => Promise<string>
  onProgress?: (done: number, total: number) => void
  now?: () => Date
}

export interface CollectedSite {
  model: SiteModel
  /** Files that could not be read or drawn; they are in the model as failures. */
  failed: number
}

/** The folder at `relPath`, found by walking the tree from the root. */
export function findFolder(root: FolderEntry, relPath: string): FolderEntry | null {
  if (root.relPath === relPath) return root
  for (const child of root.children) {
    if (child.kind !== 'folder') continue
    if (relPath === child.relPath || relPath.startsWith(`${child.relPath}/`)) {
      return findFolder(child, relPath)
    }
  }
  return null
}

function toSiteTree(folder: FolderEntry, files: FileEntry[]): SiteFolder {
  const children: SiteEntry[] = folder.children.map((child: TreeEntry) => {
    if (child.kind === 'folder') return toSiteTree(child, files)
    files.push(child)
    return { kind: child.kind, name: child.baseName, path: child.relPath }
  })
  return { kind: 'folder', name: folder.name, path: folder.relPath, children }
}

async function diagramFile(
  file: ArchonDiagram,
  deps: CollectDeps,
  compress: CollectDeps['compress'],
  links: SiteLinks
): Promise<SiteDiagram> {
  const drawn = await deps.renderers.diagram(file)
  const svg = drawn.svg === null || !compress ? drawn.svg : await compress(drawn.svg)
  return {
    kind: 'diagram',
    title: file.title,
    diagramType: file.type,
    engine: file.engine,
    tags: file.tags,
    svg,
    compressed: drawn.svg !== null && compress !== undefined,
    width: drawn.width,
    height: drawn.height,
    hotspots: drawn.hotspots,
    nodes: file.data.nodes.map(({ id, type, data }) => {
      const node: SiteNode = {
        id,
        type,
        label: data.label,
        subtitle: data.subtitle,
        description: data.description,
        tags: data.tags,
        link: null
      }
      if (data.link) links.request([data.link], ([link]) => (node.link = link ?? null))
      return node
    }),
    edges: file.data.edges.map(({ source, target, label }) => ({ source, target, label }))
  }
}

function documentFile(file: ArchonDocument, deps: CollectDeps, links: SiteLinks): SiteDocument {
  const doc: SiteDocument = {
    kind: 'document',
    title: file.title,
    tags: file.tags,
    html: deps.renderers.document(file),
    linked: []
  }
  links.request(file.linkedDiagrams, (linked) => (doc.linked = linked))
  return doc
}

/**
 * Reads every file under `scope` and draws it, one after the other (the
 * diagram renderer holds one canvas at a time). A file that fails becomes a
 * failure entry; the rest of the export goes on.
 */
export async function collectSite(
  scope: string,
  workspace: string,
  deps: CollectDeps
): Promise<CollectedSite> {
  const folder = findFolder(await deps.readTree(), scope)
  if (!folder) throw new Error('The folder no longer exists')
  const entries: FileEntry[] = []
  const tree = toSiteTree(folder, entries)
  const compress = 'compress' in deps ? deps.compress : gzipBase64
  const files: Record<string, SiteFile> = {}
  const links = new SiteLinks()
  let failed = 0

  for (const [index, entry] of entries.entries()) {
    deps.onProgress?.(index, entries.length)
    try {
      const file =
        entry.kind === 'ardiag'
          ? await deps.readDiagram(entry.relPath)
          : await deps.readDocument(entry.relPath)
      links.addFile(file.id, entry.relPath, file.title)
      files[entry.relPath] =
        'data' in file
          ? await diagramFile(file, deps, compress, links)
          : documentFile(file, deps, links)
    } catch (error) {
      failed++
      files[entry.relPath] = {
        kind: 'failed',
        title: entry.baseName,
        message: error instanceof Error ? error.message : String(error)
      }
    }
  }
  await links.resolve(deps.resolveFiles)
  deps.onProgress?.(entries.length, entries.length)

  const exportedAt = (deps.now?.() ?? new Date()).toISOString()
  return { model: { version: 1, workspace, scope, exportedAt, tree, files }, failed }
}
