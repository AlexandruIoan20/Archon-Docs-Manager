/* global AV */
// A document: its title, tags, links and body. The body HTML was sanitized when the
// page was built (`documentToHtml`); it keeps the app's `.doc-prose` look.

AV.documentView = {
  show(main, file, path) {
    const body = AV.el('div', { className: 'doc-prose' })
    body.innerHTML = file.html
    const tags = file.tags.map((tag) => AV.el('span', { className: 'av-chip', text: tag }))
    const article = AV.el('article', { className: 'doc-column av-doc' }, [
      AV.el('h1', { className: 'doc-title', text: file.title || 'Untitled' }),
      tags.length > 0 ? AV.el('div', { className: 'av-chips' }, tags) : null,
      AV.links.bar(path),
      (file.linked || []).length > 0
        ? AV.el('div', { className: 'av-used-in', attrs: { 'aria-label': 'Linked diagrams' } }, [
            AV.el('span', { className: 'av-muted', text: 'Diagrams' }),
            ...file.linked.map((link) => AV.links.button(link, null, null))
          ])
        : null,
      body.childNodes.length > 0
        ? body
        : AV.el('p', { className: 'av-muted', text: 'This document is empty' })
    ])
    main.replaceChildren(AV.el('div', { className: 'doc-scroll av-doc-scroll' }, [article]))
  }
}
