import { randomUUID } from 'crypto'
import { constants } from 'fs'
import { copyFile, mkdir, readdir, readFile, rm } from 'fs/promises'
import { basename, extname, join } from 'path'
import { fileKindFromPath } from '@/core/constants/file-extensions'
import { isSameOrInside } from '@/core/utils/rel-path'
import { AppError, isErrno } from '../errors'
import { resolveEntry } from './entries'
import { entryRef, resolveFolder, type EntryRefValue } from './file-helpers'
import { markOwnWrite } from './own-writes'
import { isHidden, normalizeRelPath } from './paths'
import { writeJsonAtomic } from './writer'

const COPY_SUFFIX = / copy(?: \d+)?$/i

/**
 * `name` if it is free in `dir`, otherwise `<name> copy`, `<name> copy 2`, …
 * Files keep their extension; copying a copy does not stack the suffix.
 */
export async function copyName(dir: string, name: string, isFolder: boolean): Promise<string> {
  const taken = new Set((await readdir(dir)).map((existing) => existing.toLowerCase()))
  if (!taken.has(name.toLowerCase())) return name
  const ext = isFolder ? '' : extname(name)
  const stem = name.slice(0, name.length - ext.length).replace(COPY_SUFFIX, '')
  for (let n = 1; ; n++) {
    const candidate = `${stem} copy${n === 1 ? '' : ` ${n}`}${ext}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
}

/**
 * The file's JSON with a new identity: the index keys files by `id`, so a copy
 * that kept it would clash with the original. `null` when the file is not a
 * JSON object with an id (a broken file is copied as it is).
 */
function withNewIdentity(text: string, now: string): object | null {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return null
  if (typeof (json as { id?: unknown }).id !== 'string') return null
  return { ...json, id: randomUUID(), created: now, lastModified: now }
}

async function copyOneFile(from: string, to: string, now: string): Promise<void> {
  if (fileKindFromPath(from) !== null) {
    const fresh = withNewIdentity(await readFile(from, 'utf8'), now)
    if (fresh) {
      await writeJsonAtomic(to, fresh)
      return
    }
  }
  markOwnWrite(to)
  await copyFile(from, to, constants.COPYFILE_EXCL)
}

/** Copies the content of `from` into the (new, empty) folder `to`. */
async function copyChildren(from: string, to: string, now: string): Promise<void> {
  for (const dirent of await readdir(from, { withFileTypes: true })) {
    // As in the tree: temp/dot files and symlinks (they could point outside) stay behind.
    if (isHidden(dirent.name) || dirent.isSymbolicLink()) continue
    const source = join(from, dirent.name)
    const target = join(to, dirent.name)
    if (dirent.isDirectory()) {
      markOwnWrite(target)
      await mkdir(target)
      await copyChildren(source, target, now)
    } else if (dirent.isFile()) {
      await copyOneFile(source, target, now)
    }
  }
}

/**
 * Copies a file or a folder (with everything in it) into `targetFolderRel`.
 * Every app file in the copy gets a new `id`; a name taken in the target
 * becomes `<name> copy`. A folder that fails half-way is removed again.
 */
export async function copyEntry(
  root: string,
  relPath: string,
  targetFolderRel: string,
  now = new Date()
): Promise<EntryRefValue> {
  const entry = await resolveEntry(root, relPath)
  const folderRel = normalizeRelPath(targetFolderRel)
  if (entry.isFolder && isSameOrInside(folderRel, entry.rel)) {
    throw new AppError('INVALID_MOVE', 'A folder cannot be copied into itself')
  }
  const dir = await resolveFolder(root, folderRel)
  const target = join(dir, await copyName(dir, basename(entry.path), entry.isFolder))
  const stamp = now.toISOString()

  if (!entry.isFolder) {
    await copyOneFile(entry.path, target, stamp)
    return entryRef(root, target)
  }

  markOwnWrite(target)
  try {
    await mkdir(target)
  } catch (error) {
    if (isErrno(error, 'EEXIST')) {
      throw new AppError('ALREADY_EXISTS', `“${basename(target)}” already exists there`)
    }
    throw error
  }
  try {
    await copyChildren(entry.path, target, stamp)
  } catch (error) {
    await rm(target, { recursive: true, force: true })
    throw error
  }
  return entryRef(root, target)
}
