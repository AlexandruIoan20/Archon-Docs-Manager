/* global AV */
// Search in file titles and in node labels, descriptions and tags.

AV.search = (function () {
  const LIMIT = 60
  let index = []

  /** A document's words, without its markup. */
  function textOf(html) {
    return new DOMParser().parseFromString(html, 'text/html').body.textContent || ''
  }

  function build(model) {
    index = []
    for (const [path, file] of Object.entries(model.files)) {
      const title = file.title || path.split('/').pop()
      const kind = file.kind === 'diagram' ? 'flow' : file.kind === 'document' ? 'file' : 'alert'
      const body = file.kind === 'document' ? textOf(file.html) : ''
      index.push({
        path,
        node: null,
        icon: kind,
        title,
        detail: path,
        text: `${title} ${(file.tags || []).join(' ')} ${body}`
      })
      if (file.kind !== 'diagram') continue
      for (const node of file.nodes) {
        if (!node.label && !node.description) continue
        index.push({
          path,
          node: node.id,
          icon: 'search',
          title: node.label || node.id,
          detail: title,
          text: `${node.label} ${node.subtitle} ${node.description} ${node.tags.join(' ')}`
        })
      }
    }
    for (const item of index) item.text = item.text.toLowerCase()
  }

  function find(query) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return []
    return index.filter((item) => words.every((w) => item.text.includes(w))).slice(0, LIMIT)
  }

  function render(list, query, onOpen) {
    const results = find(query)
    if (results.length === 0) {
      list.replaceChildren(AV.el('li', { className: 'av-empty', text: 'No results' }))
      return
    }
    list.replaceChildren(
      ...results.map((item) =>
        AV.el('li', {}, [
          AV.el(
            'button',
            {
              className: 'av-row av-result',
              attrs: { type: 'button', title: item.detail },
              on: { click: () => onOpen(item.path, item.node) }
            },
            [
              AV.icon(item.icon),
              AV.el('span', { text: item.title }),
              AV.el('small', { text: item.detail })
            ]
          )
        ])
      )
    )
  }

  return { build, find, render }
})()
