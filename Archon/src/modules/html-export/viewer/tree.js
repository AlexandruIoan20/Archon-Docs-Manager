/* global AV */
// The folder tree, as in the app's sidebar: folders open and close, files open.

AV.tree = (function () {
  let list = null
  let model = null
  let onOpen = null
  let active = ''
  /** Folders the reader closed; everything starts open. */
  const closed = new Set()

  function fileIcon(kind) {
    return kind === 'ardiag' ? 'flow' : 'file'
  }

  function fileRow(entry) {
    const file = model.files[entry.path]
    const failed = !file || file.kind === 'failed'
    const row = AV.el(
      'button',
      {
        className: `av-row${failed ? ' is-failed' : ''}`,
        attrs: {
          type: 'button',
          title: failed && file ? file.message : entry.path,
          'aria-current': entry.path === active ? 'page' : null,
          'data-path': entry.path
        },
        on: { click: () => onOpen(entry.path) }
      },
      [AV.icon(failed ? 'alert' : fileIcon(entry.kind)), AV.el('span', { text: entry.name })]
    )
    return AV.el('li', {}, [row])
  }

  function folderRow(folder) {
    const open = !closed.has(folder.path)
    const row = AV.el(
      'button',
      {
        className: 'av-row',
        attrs: { type: 'button', 'aria-expanded': String(open) },
        on: {
          click: () => {
            if (open) closed.add(folder.path)
            else closed.delete(folder.path)
            render()
          }
        }
      },
      [
        AV.icon(open ? 'chevD' : 'chevR', 12),
        AV.icon('folder'),
        AV.el('span', { text: folder.name }),
        AV.el('small', { text: String(countFiles(folder)) })
      ]
    )
    const children = open
      ? AV.el('ul', { attrs: { role: 'group' } }, folder.children.map(entry))
      : null
    return AV.el('li', {}, [row, children])
  }

  function entry(item) {
    return item.kind === 'folder' ? folderRow(item) : fileRow(item)
  }

  function countFiles(folder) {
    return folder.children.reduce(
      (sum, child) => sum + (child.kind === 'folder' ? countFiles(child) : 1),
      0
    )
  }

  function render() {
    if (!list) return
    const items = model.tree.children.map(entry)
    list.replaceChildren(...items)
    if (items.length === 0) {
      list.append(AV.el('li', { className: 'av-empty', text: 'This folder is empty' }))
    }
  }

  return {
    mount(container, siteModel, open) {
      list = container
      model = siteModel
      onOpen = open
      render()
    },
    /** Marks the open file and opens the folders above it. */
    setActive(path) {
      active = path
      const parts = path.split('/')
      for (let i = 1; i < parts.length; i++) closed.delete(parts.slice(0, i).join('/'))
      render()
      const row = list && list.querySelector('[aria-current="page"]')
      if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' })
    },
    countFiles
  }
})()
