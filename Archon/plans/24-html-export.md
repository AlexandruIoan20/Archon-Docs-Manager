# 24 — Export HTML al workspace-ului (viewer interactiv)

## Scop

Un workspace întreg, sau un singur folder din el, se exportă ca **un singur fișier `.html` autonom**.
Oricine îl deschide în browser, fără Archon, fără server și fără internet, poate:

- naviga prin arborele de foldere, la fel ca în sidebar;
- vedea fiecare diagramă, cu zoom și pan;
- da click pe un nod ca să-i citească **descrierea, tag-urile și legăturile** (ce intră în nod, ce iese, cu etichetele muchiilor). Aici e „sensul” diagramei, pe care PNG-ul și PDF-ul îl pierd;
- citi documentele `.ardoc`;
- căuta după numele fișierelor și ale nodurilor.

## Referință design

Viewer-ul reia limbajul vizual al aplicației (tokenuri, Inter, JetBrains Mono), fără chrome-ul de editare.

- **Header 48px:** numele workspace-ului (Inter 13 600), urmat de calea curentă (mono 11, `--text3`, trunchiată la mijloc).
  În dreapta: data exportului (mono 10, `--text3`).
- **Sidebar 260px**, redimensionabil între 200 și 420:
  - câmp de căutare (h30, r4) deasupra arborelui;
  - arborele, cu aceleași iconițe (folder, document, diagramă) și aceleași linii de ghidaj ca `TreeGuides`;
  - sub 720px lățime, sidebar-ul devine sertar (overlay), deschis dintr-un buton din header.
- **Zona centrală:**
  - **Diagramă:** SVG pe fundalul `--canvas`, cu grilă de puncte. Jos-dreapta, controale de zoom (−, procent, +, fit) în stilul `ZoomBar`.
    Nodurile cu descriere primesc cursor `pointer` și, la hover, un contur `--accent-border`.
  - **Document:** coloană de 640px, cu stilurile din `prose.css`, titlu 26px.
  - **Fără selecție:** un ecran gol cu numărul de diagrame și documente și indicația „Pick a file from the tree”.
- **Panoul de nod** (dreapta, 280px, overlay sub 1000px):
  - eticheta (14 600) și subtitlul (`--text2`);
  - tipul nodului (mono 10, chip);
  - descrierea, cu paragrafele păstrate;
  - tag-urile, ca chip-uri;
  - **„Incoming” / „Outgoing”**: lista muchiilor, fiecare cu eticheta ei și numele nodului de la celălalt capăt. Click pe un rând selectează și centrează acel nod;
  - se închide cu Esc sau cu ×.
- **Temă:** tema activă în aplicație la momentul exportului (vezi Decizia 6).

## Situația actuală (relevant)

- **Export pe diagramă** (plan 19): `export-canvas.ts` folosește `html-to-image` pe `.react-flow__viewport` al **tab-ului deschis** (`findViewport(tabId)`).
  O diagramă care nu e deschisă într-un tab nu are DOM, deci nu se poate exporta cu codul actual.
- **Mermaid:** `mermaidToSvg(source)` nu are nevoie de tab. Se poate folosi direct.
- **Nodurile** (`components/nodes/*`) citesc store-ul prin `DiagramStoreProvider`. Un render în afara unui tab are nevoie de un store temporar (`createDiagramStore`), neînregistrat în `store-registry`.
- **Datele nodului** (`diagramNodeDataSchema`) au deja `label`, `subtitle`, `description` și `tags`. Muchiile au `label`.
- **Documentele** sunt JSON TipTap. `@tiptap/core` exportă `generateHTML(json, extensions)`, iar schema e `DOCUMENT_EXTENSIONS` din `document-editor`.
- **Arborele:** IPC `workspace:read-tree` → `FolderEntry`. Fișierele se citesc cu `fs:read-diagram` și `fs:read-document`.
- **Salvarea:** `export:save` + `save-file.ts`. Dialogul nativ alege calea; `ExportExtension` acceptă acum `png | svg | pdf | xmi`.
- **Arhitectura:** modulele nu se importă între ele, iar compoziția se face în `App.tsx`.
- **Meniuri:** contextual pe arbore în `workspace/utils/tree-menu-items.ts`; meniul workspace-ului în `WorkspaceHeader.tsx`.

## Decizii

1. **Un singur fișier, nu un folder.** HTML, CSS, JS, SVG-uri, fonturi și date sunt toate în fișier. Se trimite ușor pe mail sau pe chat.
   Un site static cu mai multe pagini e în afara scopului; generatorul se poate extinde ulterior.
2. **Modul nou `src/modules/html-export/`**, care nu importă alte module.
   Desenarea diagramelor și a documentelor îi vine **injectată** printr-un contract din `core/types/html-export.types.ts`:
   ```ts
   interface HtmlExportRenderers {
     diagram: (file: ArchonDiagram) => Promise<RenderedDiagram>
     document: (file: ArchonDocument) => string // HTML sanitizat
   }
   ```
   `App.tsx` leagă `renderDiagramForExport` din `diagram-editor` și `documentToHtml` din `document-editor`.
   Același model ca `EditorContribution`.
3. **Desenarea diagramelor care nu sunt deschise:** un **host offscreen** în renderer.
   - Un `div` fix, în afara ecranului (`left: -100000px`, `opacity: 0`, `pointer-events: none`, `aria-hidden`), nu `display: none`, pentru că `html-to-image` are nevoie de layout.
   - `createRoot` → `DiagramStoreProvider` (store temporar) → `ReactFlow` read-only (fără handle-uri, drag sau selecție).
   - Se așteaptă `useNodesInitialized()` plus două `requestAnimationFrame`, apoi `toSvg` cu aceleași `frameOptions` ca exportul existent, apoi unmount.
   - Diagramele se desenează **secvențial**, câte una, ca memoria să rămână mică.
   - **Alternativă respinsă:** deschiderea fiecărei diagrame într-un tab. Ar strica sesiunea utilizatorului și ar fi lentă.
   - **Alternativă respinsă:** un renderer SVG propriu pentru noduri. Ar duplica fiecare tip de nod (C4, secvență, shape) și s-ar desincroniza de canvas.
4. **Click pe noduri: hotspot-uri, nu DOM-ul clonat.** `RenderedDiagram` conține, pe lângă SVG, câte un dreptunghi pentru fiecare nod: `{ id, x, y, width, height }`, în coordonatele SVG-ului (din `node.measured` și cadrul `exportFrame`).
   Viewer-ul pune deasupra SVG-ului un strat de dreptunghiuri transparente.
   Nu depindem de faptul că `html-to-image` păstrează `data-id` în `foreignObject`.
   Diagramele **Mermaid** nu au hotspot-uri: nu au `description` per nod. Se afișează doar SVG-ul.
5. **Fonturile se includ o singură dată.** Fiecare diagramă se desenează cu `skipFonts: true`, iar pagina include Inter (latin, variabil) și JetBrains Mono (latin, 400) ca `@font-face` base64, citite din pachetele `@fontsource` (import `?inline`).
   Fără asta, fiecare SVG ar repeta fonturile.
6. **Tema:** diagramele ies în tema activă, pentru că `html-to-image` copiază stilurile calculate. Viewer-ul folosește aceeași temă.
   Un toggle light/dark în viewer ar cere desenarea fiecărei diagrame de două ori; e în afara scopului.
7. **Viewer-ul e JavaScript simplu, fără framework**, în `modules/html-export/viewer/viewer.js` (`// @ts-check` + JSDoc) și `viewer.css`, importate cu `?raw`.
   Pagina finală nu are dependențe și se deschide oriunde.
8. **Datele:** un `<script type="application/json" id="archon-data">` cu arborele, fișierele, hotspot-urile și muchiile.
   În JSON, `<` devine `\u003c`, ca textul utilizatorului să nu poată închide tag-ul `<script>`. SVG-urile stau în același JSON, ca string-uri.
9. **Securitate în pagina generată:**
   - `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:">`. Pagina nu poate face cereri în rețea;
   - HTML-ul documentelor vine din `generateHTML` (schema TipTap). Link-urile se filtrează: rămân doar `http:`, `https:` și `mailto:`, cu `rel="noopener noreferrer"` și `target="_blank"`;
   - textul din panoul de nod se pune cu `textContent`, niciodată cu `innerHTML`.
10. **Erorile pe fișier nu opresc exportul.** Un fișier care nu se poate citi sau desena apare în arbore cu iconiță de avertisment și mesajul „Could not be exported”.
    La final: toast „Exported to <path>” sau „Exported to <path> (2 files skipped)”.
11. **Scrierea:** prin `export:save` existent, cu `'html'` adăugat în `ExportExtension` și `FILTERS`. Numele implicit e `<workspace>.html` sau `<folder>.html`.
    Renderer-ul nu alege calea. `MAX_EXPORT_BYTES` (200 MB) rămâne limita.

## Dependențe

- Planurile 09 (fișiere), 12 (TipTap), 18 (Mermaid), 19 (export).
- npm: niciuna nouă (`html-to-image`, `@fontsource/*` și `@tiptap/core` există deja).

## Fișiere

**Core și main**

- `src/core/types/html-export.types.ts` (nou): `RenderedDiagram`, `NodeHotspot`, `HtmlExportRenderers`, `HtmlExportScope` (`{ folderRel: string }`, unde `''` e tot workspace-ul).
- `src/core/types/export.types.ts` (modificat): `ExportExtension` include `'html'`. Canalul `export:save` rămâne neschimbat.
- `electron/modules/export/save-file.ts` (modificat): `html` în `EXPORT_EXTENSIONS` și `FILTERS` (`{ name: 'HTML page', extensions: ['html'] }`). Test.

**`diagram-editor`** (exportă rendererul, nu știe de HTML)

- `export/offscreen-host.ts` (nou): creează și curăță host-ul offscreen; `withOffscreenRoot(render, capture)`.
- `export/ReadOnlyCanvas.tsx` (nou): `ReactFlow` read-only, aceleași `nodeTypes`, `edgeTypes` și stiluri; semnalează când nodurile sunt măsurate.
- `export/render-for-export.ts` (nou): `renderDiagramForExport(file)`:
  - Mermaid → `mermaidToSvg`, fără hotspot-uri;
  - canvas → host offscreen → `toSvg` (cu `skipFonts`) + `hotspotsFor(nodes, frame)`;
  - diagramă goală → `{ svg: null }`.
- `export/hotspots.ts` (nou, pur): `hotspotsFor(nodes, bounds)` → dreptunghiuri în coordonatele cadrului.
- `export/export-canvas.ts` (modificat): `frameOptions` primește elementul viewport (nu doar `tabId`) și un flag `skipFonts`. Exportul existent nu se schimbă.
- `index.ts` (modificat): `export { renderDiagramForExport }`.

**`document-editor`**

- `utils/document-html.ts` (nou): `documentToHtml(file)` = `generateHTML(content, DOCUMENT_EXTENSIONS)` + filtrarea link-urilor.
- `index.ts` (modificat): `export { documentToHtml }`.

**`html-export`** (modul nou)

- `index.ts`: `useHtmlExport`, `HtmlExportProvider`.
- `HtmlExportProvider.tsx`: contextul prin care `App.tsx` dă rendererele.
- `collect/collect-files.ts`: parcurge `FolderEntry` din scope, citește fiecare fișier prin IPC, apelează rendererele **secvențial** și raportează progresul (`onProgress(done, total)`). Erorile devin intrări `{ status: 'failed', message }`.
- `collect/site-model.ts`: tipul `SiteModel` (arbore, fișiere, muchii per diagramă: `{ source, target, label }`, nodurile cu `label` / `subtitle` / `description` / `tags` / `type`).
- `build/build-html.ts`: `buildHtml(model, { theme, tokensCss })` → string. Asamblează CSP-ul, fonturile, `viewer.css`, tokenurile temei, JSON-ul și `viewer.js`.
- `build/escape-json.ts` (pur): `jsonForScript(value)`, cu `<`, `>`, `&`, U+2028 și U+2029 escapate.
- `build/theme-css.ts`: tokenurile temei active, citite din `getComputedStyle(document.documentElement)` (lista de variabile din `@theme`).
- `build/fonts.ts`: `@font-face` base64 din `@fontsource-variable/inter` și `@fontsource/jetbrains-mono`, subset latin.
- `viewer/viewer.js` (≤ 200 linii; se împarte în `viewer/tree.js`, `viewer/diagram-view.js`, `viewer/node-panel.js`, `viewer/search.js` dacă e nevoie, concatenate la build):
  - routing pe hash (`#/folder/file.ardiag`), deci link-urile se pot trimite și butonul Back merge;
  - arborele, cu expand/collapse;
  - pan și zoom (wheel, drag, butoane, fit; limite ca `MIN_ZOOM` / `MAX_ZOOM`);
  - stratul de hotspot-uri și panoul de nod (Incoming / Outgoing);
  - căutarea în titluri și în etichetele nodurilor; un rezultat-nod deschide diagrama și selectează nodul;
  - tastatură: `/` pentru căutare, Esc închide panoul, `+` / `-` / `0` pentru zoom.
- `viewer/viewer.css`: layout, arbore, panou, controale; folosește aceleași nume de variabile ca tokenurile aplicației.
- `hooks/useHtmlExport.ts`: `run(scope)`:
  toast de start → colectare (toast cu progres „Exporting 3 / 12…”) → `buildHtml` → `ipcClient.export.save({ extension: 'html', … })` → toast de final. Anularea dialogului închide toast-ul.

**Compoziția și meniurile**

- `src/App.tsx` (modificat): `HtmlExportProvider` cu `{ diagram: renderDiagramForExport, document: documentToHtml }`.
- `src/modules/workspace/utils/tree-menu-items.ts` (modificat): pe foldere, „Export folder as HTML…”.
  Acțiunea vine prin `actions.exportHtml(folder)`, injectată din `App.tsx`, ca workspace-ul să nu importe `html-export`.
- `src/modules/workspace/components/WorkspaceHeader.tsx` (modificat): în meniul workspace-ului, „Export workspace as HTML…”.

## Pași

1. **Spike: host-ul offscreen.** `renderDiagramForExport` pe o diagramă canvas care nu e deschisă.
   Se verifică: SVG-ul e identic vizual cu exportul SVG din plan 19; `skipFonts` nu strică textul când fontul e în pagină; timpul pe diagramă (țintă: < 500 ms pentru 50 de noduri).
   Dacă `useNodesInitialized` nu e suficient (de exemplu nodurile C4 cu dimensiuni calculate), se adaugă așteptarea pentru `document.fonts.ready`.
2. `html` în `ExportExtension` și `save-file.ts` + test.
3. `hotspots.ts` + teste pure (cadru cu padding, noduri redimensionate, noduri cu `measured` lipsă → dimensiunea implicită a tipului).
4. `ReadOnlyCanvas`, `offscreen-host`, `render-for-export` + test de componentă (host-ul e curățat și după eroare).
5. `documentToHtml` + teste: titluri, liste, cod, link `javascript:` eliminat.
6. Modulul `html-export`: `escape-json` (teste cu `</script>` în etichete), `site-model`, `collect-files` (test cu IPC mock: un fișier invalid nu oprește exportul; progresul ajunge la total), `build-html` (snapshot pe un model mic).
7. Viewer-ul: `viewer.js` și `viewer.css`.
   Test în jsdom: se încarcă HTML-ul generat, se navighează prin hash, click pe un hotspot deschide panoul cu descrierea, căutarea găsește un nod.
8. `useHtmlExport` + legarea în `App.tsx`, meniul contextual al folderelor și meniul workspace-ului.
9. **Verificare manuală:**
   - workspace cu diagrame canvas (flowchart, C4, secvență), Mermaid, documente, foldere imbricate și o diagramă goală;
   - fișierul se deschide în Chrome, Firefox și un browser Chromium **fără rețea**; DevTools nu arată nicio cerere și nicio eroare CSP;
   - tema dark și light;
   - viewer-ul la 720×480 și la 2560×1440;
   - un workspace cu ~50 de diagrame: durata exportului și mărimea fișierului se notează în PR.
10. Actualizarea `ARCHITECTURE.md` (modulul nou, fișierele noi din `diagram-editor` și `document-editor`).

## Criterii de acceptare

- „Export workspace as HTML…” și „Export folder as HTML…” produc un singur fișier `.html`, salvat prin dialogul nativ.
- Fișierul se deschide offline, în orice browser modern, și nu face nicio cerere în rețea.
- Arborele din viewer are aceeași structură ca sidebar-ul pentru scope-ul ales.
- Diagramele canvas arată la fel ca exportul SVG din aplicație. Diagramele Mermaid se afișează.
- Click pe un nod canvas arată eticheta, subtitlul, descrierea, tag-urile și muchiile care intră și ies; click pe o muchie din listă duce la nodul de la celălalt capăt.
- Documentele se citesc cu formatarea lor; link-urile nesigure nu apar.
- Căutarea găsește fișiere după titlu și noduri după etichetă.
- Un fișier corupt apare marcat în viewer, iar restul exportului reușește.
- Exportul nu deschide tab-uri, nu schimbă viewport-ul, selecția sau sesiunea și nu marchează nimic `dirty`.
- `npm run typecheck && npm run lint && npm test && npx electron-vite build` trec.

## Commit

`feat(html-export): self-contained html viewer for the workspace`

## În afara scopului

- Toggle light/dark în viewer (ar dubla desenarea diagramelor).
- Legături între diagrame (un nod care deschide altă diagramă, drill-down C4).
- Site static cu mai multe fișiere, PDF „carte”, export Markdown.
- Includerea diagramelor în documente (planul „diagrame în documente”, separat).
- Actualizarea automată a fișierului exportat când se schimbă workspace-ul.
- Diagramele Mermaid cu panou de nod.

## Note de implementare (abateri față de plan)
- **Host-ul offscreen e un portal în arborele aplicației**, nu un `createRoot` separat (`ExportRenderHost`, montat în `App.tsx`).
  Nodurile citesc setările prin React Query; într-un root separat n-ar fi avut providerii aplicației.
- **Măsurarea nodurilor e sincronă.** React Flow își măsoară nodurile pe un `ResizeObserver`, iar acesta, ca și `requestAnimationFrame`, nu rulează cât fereastra e ascunsă sau minimizată.
  Primul test a arătat exact asta: fără cadre, muchiile nu apăreau și exportul expira.
  `useCaptureWhenReady` apelează `updateNodeInternals` din store-ul React Flow pe toate nodurile din DOM și așteaptă cu `MessageChannel` (nethrottled), nu cu cadre.
  Verificat cu fereastra minimizată: ~80 ms pe diagramă, toate muchiile prezente.
- **Bug existent reparat (plan 19):** `html-to-image` clonează `<svg>` fără stiluri, deci liniile muchiilor ieșeau fără `stroke` și în exportul PNG/SVG.
  `svg-styles.ts` scrie stilurile calculate pe formele SVG pe durata capturii și le restaurează exact după. Exportul pe diagramă beneficiază de aceeași reparație.
- **SVG-urile se comprimă** (gzip + base64), iar viewer-ul le decomprimă cu `DecompressionStream` la deschidere.
  O captură repetă stilul calculat complet al fiecărui element: „Phishing triage” are 579 KB brut și 28 KB comprimat.
  Necesită Chrome 80+, Firefox 113+, Safari 16.4+.
- **Fără `HtmlExportProvider`:** `App.tsx` dă rendererele direct lui `useHtmlExport`. `WorkspaceSidebar` primește `onExportHtml` (meniul folderului și meniul workspace-ului), deci `workspace` nu importă `html-export`.
- **`HtmlExportRenderers.documentCss`:** tipografia `.doc-prose` vine tot din `document-editor`, ca documentele să arate ca în aplicație.
- **Link-urile nesigure devin text**, nu link-uri fără `href`.
- **Căutarea** acoperă și textul documentelor, nu doar titlurile și nodurile.
- **`file://`:** unde browserul refuză `history.replaceState`, selecția merge mai departe, doar fără nod în adresă.
- **Măsurători** pe un workspace de test (3 diagrame canvas/Mermaid, una goală, una coruptă, un document): exportul complet durează ~250 ms, iar pagina are ~190 KB.
