import { AppError } from '../errors'
import { getIndexStatus, getLinksRepo, getSearchRepo, rebuildIndex } from '../index-service'
import { handleResult } from './typed-ipc'

/** Workspace index, full-text search (plan 10; UI in plan 20) and file links (plan 25). */
export function registerDbHandlers(): void {
  handleResult('index:get-status', () => getIndexStatus())
  handleResult('index:rebuild', () => rebuildIndex())
  handleResult('index:list-tags', () => getSearchRepo().listTags())

  // Links between files (plan 25).
  handleResult('index:resolve-files', (_event, fileIds) => {
    if (!Array.isArray(fileIds)) throw new AppError('INVALID_ARGUMENT', 'File ids must be a list')
    return getLinksRepo().resolve(fileIds.filter((id): id is string => typeof id === 'string'))
  })
  handleResult('index:backlinks', (_event, relPath) => {
    if (typeof relPath !== 'string') throw new AppError('INVALID_ARGUMENT', 'Path must be a string')
    return getLinksRepo().backlinks(relPath)
  })

  handleResult('search:query', (_event, text, limit) => {
    if (typeof text !== 'string') throw new AppError('INVALID_ARGUMENT', 'Query must be a string')
    return getSearchRepo().query(text.slice(0, 500), limit)
  })
}
