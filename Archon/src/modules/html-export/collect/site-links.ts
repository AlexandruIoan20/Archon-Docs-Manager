import type { IndexedFile } from '@/core/types'
import type { SiteLink } from './site-model'

/**
 * Links are file ids in the workspace and paths in the page: this turns one
 * into the other once every file is read (plan 25). An id outside the export
 * keeps its title (from the index) and loses its path; an unknown id is dropped.
 */
export class SiteLinks {
  private readonly known = new Map<string, SiteLink>()
  private readonly pending: { ids: string[]; apply: (links: SiteLink[]) => void }[] = []

  /** A file of the export, under its id and under the index's id for a copy (`id@path`). */
  addFile(id: string, path: string, title: string): void {
    const link = { path, title: title || path }
    this.known.set(id, link)
    this.known.set(`${id}@${path}`, link)
  }

  /** `apply` gets the links found for `ids`, in their order, once `resolve` runs. */
  request(ids: readonly string[], apply: (links: SiteLink[]) => void): void {
    if (ids.length > 0) this.pending.push({ ids: [...ids], apply })
  }

  async resolve(lookup?: (ids: string[]) => Promise<IndexedFile[]>): Promise<void> {
    const outside = [...new Set(this.pending.flatMap((p) => p.ids))].filter(
      (id) => !this.known.has(id)
    )
    const found = new Map<string, SiteLink>()
    if (outside.length > 0 && lookup) {
      const files = await lookup(outside).catch(() => [])
      for (const file of files)
        found.set(file.fileId, { path: null, title: file.title || file.relPath })
    }
    for (const { ids, apply } of this.pending) {
      apply(ids.flatMap((id) => this.known.get(id) ?? found.get(id) ?? []))
    }
  }
}
