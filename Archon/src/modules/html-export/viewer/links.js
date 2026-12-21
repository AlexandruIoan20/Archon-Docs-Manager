/* global AV */
// Links between files (plan 25): what a node opens, and what links to a file.
// `AV.navigate(path, node)` comes from main.js.

AV.links = (function () {
  let usedIn = new Map()

  function add(path, entry) {
    if (!usedIn.has(path)) usedIn.set(path, [])
    usedIn.get(path).push(entry)
  }

  const iconFor = (path) => (path.endsWith('.ardoc') ? 'file' : 'flow')

  /** Opens `link.path` (on `node`); a file left out of the export is only named. */
  function button(link, detail, node) {
    if (link.path === null) {
      return AV.el(
        'span',
        { className: 'av-link is-outside', attrs: { title: 'Not in this export' } },
        [
          AV.icon('link', 12),
          AV.el('span', { className: 'av-link-node', text: link.title }),
          AV.el('span', { className: 'av-link-label', text: 'not exported' })
        ]
      )
    }
    return AV.el(
      'button',
      {
        className: 'av-link',
        attrs: { type: 'button', title: `Open ${link.title}` },
        on: { click: () => AV.navigate(link.path, node || null) }
      },
      [
        AV.icon(iconFor(link.path), 12),
        AV.el('span', { className: 'av-link-node', text: link.title }),
        detail ? AV.el('span', { className: 'av-link-label', text: detail }) : null
      ]
    )
  }

  return {
    build(model) {
      usedIn = new Map()
      for (const [path, file] of Object.entries(model.files)) {
        const title = file.title || path
        if (file.kind === 'diagram') {
          for (const node of file.nodes) {
            const target = node.link && node.link.path
            if (target && target !== path) {
              add(target, { path, title, nodeId: node.id, nodeLabel: node.label || node.id })
            }
          }
        } else if (file.kind === 'document') {
          for (const link of file.linked || []) {
            if (link.path) add(link.path, { path, title, nodeId: null, nodeLabel: null })
          }
        }
      }
    },
    usedIn: (path) => usedIn.get(path) || [],
    button,
    /** „Used in …” under a file's title, each entry opening the node that links here. */
    bar(path) {
      const entries = usedIn.get(path) || []
      if (entries.length === 0) return null
      return AV.el('div', { className: 'av-used-in', attrs: { 'aria-label': 'Used in' } }, [
        AV.el('span', { className: 'av-muted', text: 'Used in' }),
        ...entries.map((e) => button({ path: e.path, title: e.title }, e.nodeLabel, e.nodeId))
      ])
    }
  }
})()
