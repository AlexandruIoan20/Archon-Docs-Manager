/* global AV */
// One diagram: its SVG with pan and zoom, a clickable box over each node, and
// the node panel. The zoom limits match the app's canvas.

AV.diagramView = (function () {
  const MIN_ZOOM = 0.1
  const MAX_ZOOM = 4
  let view = null

  function apply() {
    const { world, zoomLabel, k, x, y } = view
    world.style.transform = `translate(${x}px, ${y}px) scale(${k})`
    zoomLabel.textContent = `${Math.round(k * 100)}%`
  }

  function zoomAt(factor, px, py) {
    const k = AV.clamp(view.k * factor, MIN_ZOOM, MAX_ZOOM)
    view.x = px - (px - view.x) * (k / view.k)
    view.y = py - (py - view.y) * (k / view.k)
    view.k = k
    apply()
  }

  function fit() {
    const { stage, diagram } = view
    const w = stage.clientWidth || 800
    const h = stage.clientHeight || 600
    const k = AV.clamp(Math.min(w / diagram.width, h / diagram.height) * 0.92, MIN_ZOOM, 1)
    view.k = k
    view.x = (w - diagram.width * k) / 2
    view.y = (h - diagram.height * k) / 2
    apply()
  }

  function centerOn(spot) {
    const { stage, k } = view
    view.x = (stage.clientWidth || 800) / 2 - (spot.x + spot.width / 2) * k
    view.y = (stage.clientHeight || 600) / 2 - (spot.y + spot.height / 2) * k
    apply()
  }

  function select(id, center) {
    if (!view) return
    for (const box of view.boxes.values()) box.classList.remove('is-selected')
    const box = id ? view.boxes.get(id) : null
    if (!box || !AV.panel.open(view.diagram, id, (other) => select(other, true))) {
      AV.panel.close()
      view.onSelect(null)
      return
    }
    box.classList.add('is-selected')
    if (center) centerOn(view.diagram.hotspots.find((s) => s.id === id))
    view.onSelect(id)
  }

  function hotspot(spot) {
    const label = AV.panel.labelOf(view.diagram, spot.id)
    const node = view.diagram.nodes.find((n) => n.id === spot.id)
    const target = node && node.link && node.link.path
    const box = AV.el('button', {
      className: target ? 'av-hotspot has-link' : 'av-hotspot',
      attrs: {
        type: 'button',
        'aria-label': label,
        title: target ? `${label} · double-click to open ${node.link.title}` : label,
        style: `left:${spot.x}px;top:${spot.y}px;width:${spot.width}px;height:${spot.height}px`
      },
      on: {
        click: () => {
          if (!view.dragged) select(spot.id, false)
        },
        dblclick: () => {
          if (target && !view.dragged) AV.navigate(target, null)
        }
      }
    })
    view.boxes.set(spot.id, box)
    return box
  }

  function bindGestures(stage) {
    let start = null
    stage.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.target.closest('.av-zoom')) return
      start = { px: event.clientX, py: event.clientY, x: view.x, y: view.y, id: event.pointerId }
      view.dragged = false
    })
    stage.addEventListener('pointermove', (event) => {
      if (!start || event.pointerId !== start.id) return
      const dx = event.clientX - start.px
      const dy = event.clientY - start.py
      if (!view.dragged && Math.hypot(dx, dy) < 4) return
      if (!view.dragged) stage.setPointerCapture(event.pointerId)
      view.dragged = true
      stage.classList.add('is-panning')
      view.x = start.x + dx
      view.y = start.y + dy
      apply()
    })
    const end = () => {
      start = null
      stage.classList.remove('is-panning')
    }
    stage.addEventListener('pointerup', end)
    stage.addEventListener('pointercancel', end)
    stage.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault()
        const rect = stage.getBoundingClientRect()
        const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015))
        zoomAt(factor, event.clientX - rect.left, event.clientY - rect.top)
      },
      { passive: false }
    )
  }

  function zoomBar() {
    const button = (icon, label, run) =>
      AV.el(
        'button',
        {
          className: 'av-btn',
          attrs: { type: 'button', 'aria-label': label, title: label },
          on: { click: run }
        },
        [AV.icon(icon)]
      )
    const center = (f) => () => zoomAt(f, view.stage.clientWidth / 2, view.stage.clientHeight / 2)
    view.zoomLabel = AV.el('span', { className: 'av-zoom-label', text: '100%' })
    return AV.el('div', { className: 'av-zoom' }, [
      button('minus', 'Zoom out', center(1 / 1.2)),
      view.zoomLabel,
      button('plus', 'Zoom in', center(1.2)),
      button('fit', 'Fit to screen', fit)
    ])
  }

  async function draw(token) {
    const { diagram } = view
    const text = diagram.compressed ? await AV.inflate(diagram.svg) : diagram.svg
    if (!view || view.token !== token) return
    const svg = AV.parseSvg(text)
    svg.setAttribute('class', 'av-svg')
    const boxes = AV.el('div', { className: 'av-hotspots' }, diagram.hotspots.map(hotspot))
    view.world.replaceChildren(svg, boxes)
    fit()
    if (view.initialNode) select(view.initialNode, true)
  }

  return {
    /** Draws `diagram` into `stage`; `onSelect(id | null)` follows the panel. */
    show(stage, panel, diagram, options) {
      const token = {}
      view = {
        token,
        stage,
        diagram,
        k: 1,
        x: 0,
        y: 0,
        boxes: new Map(),
        dragged: false,
        initialNode: options.node,
        onSelect: options.onSelect
      }
      view.world = AV.el('div', { className: 'av-world' }, [
        AV.el('p', { className: 'av-muted av-loading', text: 'Loading…' })
      ])
      stage.replaceChildren(view.world, zoomBar())
      AV.panel.mount(panel, () => select(null))
      AV.panel.close()
      bindGestures(stage)
      return draw(token).catch((error) => {
        if (view && view.token === token) {
          view.world.replaceChildren(
            AV.el('p', {
              className: 'av-muted',
              text: `This diagram could not be shown: ${error.message}`
            })
          )
        }
      })
    },
    select,
    fit: () => view && fit(),
    zoom: (factor) =>
      view && zoomAt(factor, view.stage.clientWidth / 2, view.stage.clientHeight / 2),
    hide() {
      view = null
      AV.panel.close()
    }
  }
})()
