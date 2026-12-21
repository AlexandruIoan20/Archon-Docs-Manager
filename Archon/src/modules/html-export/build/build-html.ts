import type { SiteModel } from '../collect/site-model'
import viewerCss from '../viewer/viewer.css?raw'
import treeCss from '../viewer/viewer-tree.css?raw'
import viewsCss from '../viewer/viewer-views.css?raw'
import panelCss from '../viewer/viewer-panel.css?raw'
import utilJs from '../viewer/util.js?raw'
import linksJs from '../viewer/links.js?raw'
import treeJs from '../viewer/tree.js?raw'
import panelJs from '../viewer/node-panel.js?raw'
import diagramJs from '../viewer/diagram-view.js?raw'
import documentJs from '../viewer/document-view.js?raw'
import searchJs from '../viewer/search.js?raw'
import mainJs from '../viewer/main.js?raw'
import { VIEWER_ICONS } from './viewer-icons'
import { jsonForScript } from './json-for-script'

/** In this order: each file uses what the ones before it put on `AV`. */
const VIEWER_SCRIPTS = [utilJs, linksJs, treeJs, panelJs, diagramJs, documentJs, searchJs, mainJs]

/**
 * The page may run its own inline script and styles and read `data:` fonts,
 * and nothing else: no request leaves it, whatever the content.
 */
export const VIEWER_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data:',
  'font-src data:',
  "base-uri 'none'",
  "form-action 'none'"
].join('; ')

export interface BuildOptions {
  theme: 'dark' | 'light'
  /** `:root` tokens of the theme (`themeCss`). */
  tokensCss: string
  fontsCss: string
  /** `.doc-prose` typography, from the document editor. */
  documentCss: string
}

function escapeText(text: string): string {
  return text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
}

/** Our own code and CSS never close their tag; this keeps it that way. */
function guard(source: string, tag: 'script' | 'style'): string {
  return source.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`)
}

/** The whole viewer as one self-contained HTML document. */
export function buildHtml(model: SiteModel, options: BuildOptions): string {
  const title = model.scope ? `${model.tree.name} · ${model.workspace}` : model.workspace
  const css = [
    options.fontsCss,
    options.tokensCss,
    viewerCss,
    treeCss,
    viewsCss,
    panelCss,
    options.documentCss
  ].join('\n')
  const script = `(function () {\n'use strict';\nconst AV = { icons: ${jsonForScript(VIEWER_ICONS)} };\n${VIEWER_SCRIPTS.join('\n')}\n})();`
  return `<!DOCTYPE html>
<html lang="en" data-theme="${options.theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${VIEWER_CSP}">
<meta name="generator" content="Archon Docs Studio">
<title>${escapeText(title)}</title>
<style>
${guard(css, 'style')}
</style>
</head>
<body>
<noscript><p class="av-noscript">This page needs JavaScript to show the diagrams.</p></noscript>
<div id="av-app" class="av-app"></div>
<script type="application/json" id="archon-data">${jsonForScript(model)}</script>
<script>
${guard(script, 'script')}
</script>
</body>
</html>
`
}
