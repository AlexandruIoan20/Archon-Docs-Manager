/* global AV */
// Boot: reads the data, lays out header, sidebar and main area, and follows
// the hash (`#/folder/file.ardiag?node=N3`), so links can be shared and Back works.

;(function boot() {
  const model = JSON.parse(document.getElementById('archon-data').textContent)
  const app = document.getElementById('av-app')
  let currentPath = null

  const pathLabel = AV.el('span', { className: 'av-path' })
  const menu = AV.el(
    'button',
    {
      className: 'av-btn av-menu',
      attrs: { type: 'button', 'aria-label': 'Files' },
      on: { click: () => app.classList.toggle('is-drawer-open') }
    },
    [AV.icon('menu')]
  )
  const header = AV.el('header', { className: 'av-header' }, [
    menu,
    AV.el('span', { className: 'av-brand', text: model.workspace }),
    pathLabel,
    AV.el('span', { className: 'av-date', text: `Exported ${AV.formatDate(model.exportedAt)}` })
  ])

  const search = AV.el('input', {
    className: 'av-search',
    attrs: { type: 'search', placeholder: 'Search  (press /)', 'aria-label': 'Search' }
  })
  const treeList = AV.el('ul', {
    className: 'av-list',
    attrs: { role: 'tree', 'aria-label': 'Files' }
  })
  const results = AV.el('ul', { className: 'av-list', attrs: { 'aria-label': 'Search results' } })
  results.hidden = true
  const resize = AV.el('div', {
    className: 'av-resize',
    attrs: { role: 'separator', 'aria-label': 'Resize sidebar' }
  })
  const side = AV.el('aside', { className: 'av-side' }, [search, treeList, results, resize])
  const main = AV.el('main', { className: 'av-main' })
  app.replaceChildren(header, side, main)

  function open(path, node) {
    const hash = AV.formatHash(path, node)
    if (location.hash === hash) route()
    else location.hash = hash
  }
  AV.navigate = open

  /** The selected node goes in the address, so the link shows it; where the browser refuses (some file:// pages), the page just goes on. */
  function keepInUrl(hash) {
    try {
      history.replaceState(null, '', hash)
    } catch {
      // Nothing lost but the link to the node.
    }
  }

  function welcome() {
    const files = Object.values(model.files)
    const diagrams = files.filter((f) => f.kind === 'diagram').length
    const documents = files.filter((f) => f.kind === 'document').length
    main.replaceChildren(
      AV.el('div', { className: 'av-welcome' }, [
        AV.el('strong', { text: model.scope ? model.tree.name : model.workspace }),
        AV.el('span', { text: `${diagrams} diagrams · ${documents} documents` }),
        AV.el('span', { className: 'av-muted', text: 'Pick a file from the tree' })
      ])
    )
  }

  function showDiagram(path, file, node) {
    const chips = [AV.el('span', { className: 'av-chip', text: AV.formatType(file.diagramType) })]
    if (file.engine === 'mermaid')
      chips.push(AV.el('span', { className: 'av-chip', text: 'Mermaid' }))
    for (const tag of file.tags) chips.push(AV.el('span', { className: 'av-chip', text: tag }))
    const stage = AV.el('div', {
      className: 'av-stage',
      attrs: { tabindex: '0', 'aria-label': `Diagram ${file.title}` }
    })
    const panel = AV.el('aside', { className: 'av-panel', attrs: { 'aria-label': 'Node details' } })
    panel.hidden = true
    main.replaceChildren(
      AV.el('div', { className: 'av-diagram' }, [
        AV.el('div', { className: 'av-view-head' }, [
          AV.el('h1', { text: file.title || 'Untitled' }),
          AV.el('div', { className: 'av-chips' }, chips),
          AV.links.bar(path)
        ]),
        AV.el('div', { className: 'av-diagram-body' }, [stage, panel])
      ])
    )
    if (file.svg === null) {
      stage.replaceChildren(
        AV.el('p', { className: 'av-muted av-loading', text: 'This diagram is empty' })
      )
      return
    }
    AV.diagramView.show(stage, panel, file, {
      node,
      onSelect: (id) => keepInUrl(AV.formatHash(path, id))
    })
  }

  function route() {
    const { path, node } = AV.parseHash(location.hash)
    const file = model.files[path]
    if (path === currentPath && file && file.kind === 'diagram') {
      AV.diagramView.select(node, true)
      return
    }
    AV.diagramView.hide()
    currentPath = file ? path : null
    pathLabel.textContent = file ? path : ''
    AV.tree.setActive(currentPath || '')
    app.classList.remove('is-drawer-open')
    if (!file) return welcome()
    document.title = `${file.title || path} · ${model.workspace}`
    if (file.kind === 'diagram') return showDiagram(path, file, node)
    if (file.kind === 'document') return AV.documentView.show(main, file, path)
    main.replaceChildren(
      AV.el('div', { className: 'av-welcome' }, [
        AV.el('strong', { text: file.title }),
        AV.el('span', { text: `Could not be exported: ${file.message}` })
      ])
    )
  }

  search.addEventListener('input', () => {
    const query = search.value.trim()
    treeList.hidden = query !== ''
    results.hidden = query === ''
    if (query) AV.search.render(results, query, open)
  })

  resize.addEventListener('pointerdown', (event) => {
    resize.setPointerCapture(event.pointerId)
    const move = (e) => app.style.setProperty('--av-side', `${AV.clamp(e.clientX, 200, 420)}px`)
    const up = () => {
      resize.removeEventListener('pointermove', move)
      resize.removeEventListener('pointerup', up)
    }
    resize.addEventListener('pointermove', move)
    resize.addEventListener('pointerup', up)
  })
  resize.addEventListener('dblclick', () => app.style.removeProperty('--av-side'))

  document.addEventListener('keydown', (event) => {
    const typing = event.target instanceof HTMLInputElement
    if (event.key === 'Escape') {
      if (AV.panel.isOpen()) AV.diagramView.select(null)
      else if (typing) search.blur()
      app.classList.remove('is-drawer-open')
      return
    }
    if (typing || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === '/') {
      event.preventDefault()
      search.focus()
    } else if (event.key === '+' || event.key === '=') AV.diagramView.zoom(1.2)
    else if (event.key === '-') AV.diagramView.zoom(1 / 1.2)
    else if (event.key === '0') AV.diagramView.fit()
  })

  AV.search.build(model)
  AV.links.build(model)
  AV.tree.mount(treeList, model, (path) => open(path, null))
  window.addEventListener('hashchange', route)
  route()
})()
