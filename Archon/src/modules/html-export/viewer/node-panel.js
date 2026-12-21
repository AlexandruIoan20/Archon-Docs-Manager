/* global AV */
// The node panel: what a node means (description, tags), what it opens and how it connects.
// Every text goes in through textContent, never as HTML.

AV.panel = (function () {
  let aside = null
  let onClose = null

  function labelOf(diagram, id) {
    const node = diagram.nodes.find((n) => n.id === id)
    return (node && (node.label || node.subtitle)) || id
  }

  function section(title, children) {
    return AV.el('section', { className: 'av-panel-section' }, [
      AV.el('h3', { text: title }),
      ...children
    ])
  }

  function links(diagram, node, direction, onGoto) {
    const outgoing = direction === 'out'
    const edges = diagram.edges.filter((e) => (outgoing ? e.source : e.target) === node.id)
    if (edges.length === 0) return [AV.el('p', { className: 'av-muted', text: 'None' })]
    const items = edges.map((edge) => {
      const other = outgoing ? edge.target : edge.source
      return AV.el('li', {}, [
        AV.el(
          'button',
          {
            className: 'av-link',
            attrs: { type: 'button', title: `Go to ${labelOf(diagram, other)}` },
            on: { click: () => onGoto(other) }
          },
          [
            AV.el('span', { className: 'av-link-arrow', text: outgoing ? '→' : '←' }),
            AV.el('span', { className: 'av-link-node', text: labelOf(diagram, other) }),
            edge.label ? AV.el('span', { className: 'av-link-label', text: edge.label }) : null
          ]
        )
      ])
    })
    return [AV.el('ul', { className: 'av-links' }, items)]
  }

  function render(diagram, node, onGoto) {
    const head = AV.el('header', { className: 'av-panel-head' }, [
      AV.el('div', {}, [
        AV.el('h2', { text: node.label || node.id }),
        node.subtitle ? AV.el('p', { className: 'av-muted', text: node.subtitle }) : null
      ]),
      AV.el(
        'button',
        {
          className: 'av-btn',
          attrs: { type: 'button', 'aria-label': 'Close' },
          on: { click: () => onClose && onClose() }
        },
        [AV.icon('close')]
      )
    ])
    const chips = [AV.el('span', { className: 'av-chip', text: AV.formatType(node.type) })]
    const body = [
      head,
      AV.el('div', { className: 'av-chips' }, chips),
      section('Description', [
        node.description
          ? AV.el('p', { className: 'av-description', text: node.description })
          : AV.el('p', { className: 'av-muted', text: 'No description' })
      ])
    ]
    if (node.tags.length > 0) {
      const tags = node.tags.map((tag) => AV.el('span', { className: 'av-chip', text: tag }))
      body.push(section('Tags', [AV.el('div', { className: 'av-chips' }, tags)]))
    }
    if (node.link) {
      const hint = node.link.path ? 'Double-click the node to open it' : null
      body.push(
        section('Opens', [
          AV.links.button(node.link, null, null),
          hint ? AV.el('p', { className: 'av-muted av-hint', text: hint }) : null
        ])
      )
    }
    body.push(section('Incoming', links(diagram, node, 'in', onGoto)))
    body.push(section('Outgoing', links(diagram, node, 'out', onGoto)))
    aside.replaceChildren(...body)
  }

  return {
    mount(container, close) {
      aside = container
      onClose = close
    },
    open(diagram, nodeId, onGoto) {
      const node = diagram.nodes.find((n) => n.id === nodeId)
      if (!node || !aside) return false
      render(diagram, node, onGoto)
      aside.hidden = false
      return true
    },
    close() {
      if (!aside) return
      aside.hidden = true
      aside.replaceChildren()
    },
    isOpen() {
      return Boolean(aside && !aside.hidden)
    },
    labelOf
  }
})()
