import { buildHtml } from '../build/build-html'
import { collectSite } from '../collect/collect-site'
import { HOTSPOTS, resolveOutside, RUNBOOK, TREE, TRIAGE } from './site-fixture'

/**
 * A small exported page: one diagram, one failure, one document, linking to
 * each other and to a file left out; the SVG carries a handler to strip.
 */
export async function samplePage(): Promise<string> {
  const { model } = await collectSite('', 'SOC <Demo>', {
    readTree: () => Promise.resolve(TREE),
    readDiagram: (path) =>
      path.endsWith('Broken.ardiag') ? Promise.reject(new Error('bad')) : Promise.resolve(TRIAGE),
    readDocument: () => Promise.resolve(RUNBOOK),
    resolveFiles: resolveOutside,
    renderers: {
      diagram: () =>
        Promise.resolve({
          svg: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="160" onload="alert(1)"><rect width="10" height="10"/></svg>',
          width: 640,
          height: 160,
          hotspots: HOTSPOTS
        }),
      document: () => '<p>Isolate the <strong>host</strong>.</p>'
    },
    compress: undefined
  })
  return buildHtml(model, {
    theme: 'dark',
    tokensCss: ':root { --bg: #000; }',
    fontsCss: '',
    documentCss: '.doc-prose { color: red; }'
  })
}
