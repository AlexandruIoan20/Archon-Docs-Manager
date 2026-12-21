# 25 — Legături între noduri și fișiere (drill-down, zoom C4)

## Scop

Un nod poate deschide un alt fișier: o diagramă sau un document.
Exemple: un pas dintr-un playbook trimite la sub-playbook-ul sau la runbook-ul lui, un pachet UML la diagrama lui de clase, un sistem C4 la diagrama lui Container.
Diagramele separate devin astfel o documentație prin care se poate naviga, în aplicație și în pagina HTML exportată (plan 24).

Două părți:

1. **General:** orice nod (în afară de separatoarele de secvență) are un câmp `link`.
   Legătura se urmează cu dublu-click sau cu iconița de pe nod.
   Fiecare fișier arată ce trimite spre el („Used in”).
2. **C4:** pe un sistem, „Create container diagram”; pe un container, „Create component diagram”.
   Acțiunea creează nivelul următor, deja populat, și îl leagă de nod.
   Butonul „↑” din diagrama nouă duce înapoi la nodul de unde s-a intrat.

## Referință design

- **Iconița de legătură:** cerc de 18px pe marginea de sus a nodului, aproape de dreapta (`right: 14px`), ca să nu acopere colțul de redimensionare și nici handle-ul de sus.
  Fundal `--surface`, contur `--accent-border`, iconiță `link` în `--accent`; roșie (`--danger`, iconiță `alert`) când fișierul nu mai există.
- **Panoul de proprietăți, secțiunea LINK** (sub tag-uri):
  - fără legătură: „Link to a file…” și, pentru C4, „Create container/component diagram”;
  - cu legătură: rândul fișierului (iconiță, titlu, cale mono), plus „Change” și ×;
  - legătură ruptă: „The linked file was not found…” în `--danger`.
- **Fără selecție** (și în panoul diagramelor Mermaid): secțiunea USED IN, cu nodurile și documentele care trimit aici.
  Un rând deschide diagrama pe nodul respectiv.
- **Butonul „↑”** (stânga-sus pe canvas, h28, stilul `ZoomBar`):
  - un singur nod-părinte: „↑ System context › Payment System”;
  - mai mulți: „↑ Used in N diagrams ▾”, cu un meniu.
- **Documentele:** „Linked diagrams” afișează titlul fiecărei diagrame, nu id-ul. Fiecare se deschide la click și se poate scoate cu ×. Dedesubt apare USED IN.
- **Viewer-ul HTML:**
  - panoul de nod are secțiunea OPENS;
  - dublu-click pe nod urmează legătura;
  - sub titlul fiecărui fișier apare „Used in …”, iar la documente „Diagrams …”.

## Situația actuală (relevant)

- `diagramNodeDataSchema` e `looseObject`: un câmp nou nu se pierde în fișierele vechi.
- Documentele au deja `linkedDiagrams` (id-uri de fișier), indexate în `doc_links`. Inspectorul le afișa ca id-uri brute.
- Indexul (`files`) leagă `id` de `rel_path`. O copie care repetă un id primește în index id-ul `id@cale`.
- Paleta de căutare primește `onPick` și un filtru de tip: e selectorul de fișier.
- Scrierile aplicației sunt reindexate în main (`reindexPaths`), dar renderer-ul nu afla când s-a terminat.

## Decizii

1. **Legătura se ține prin id-ul fișierului, nu prin cale.** Redenumirea sau mutarea țintei nu o rupe (același principiu ca `linkedDiagrams`).
   Calea se află din index (`index:resolve-files`).
2. **Index: tabelul `node_links`** (migrația 003), cu cascadă de la `diagram_nodes`.
   „Used in” vine din `index:backlinks(relPath)`: nodurile, apoi documentele (`doc_links`). Un nod care trimite spre propria diagramă nu apare.
3. **Evenimentul `index:updated`** (debounce 80 ms) după fiecare reindexare și după sync-ul complet.
   Renderer-ul invalidează toate query-urile `['index', …]`, astfel că legăturile, „Used in” și sugestiile de tag-uri se actualizează singure.
4. **„↑” vine din backlinks, nu dintr-un istoric de navigare:** e persistent și funcționează după repornirea aplicației.
5. **Zoom C4 = diagramă nouă, pre-populată:**
   - granița (N1, cu tipul „Software System” sau „Container”);
   - un element de pornire în graniță (N2);
   - vecinii nodului din diagrama-părinte, copiați: cei care intră în nod în stânga, cei spre care iese în dreapta;
   - relațiile lor, cu etichete, mutate pe N2.
   Fișierul se creează în același folder, cu titlul „<Nume> containers” sau „<Nume> components”, și se deschide cu N2 selectat.
6. **Exportul HTML** rezolvă legăturile după ce a citit toate fișierele (`SiteLinks`):
   - fișierele din export devin căi;
   - cele din afara lui își păstrează titlul (din index) și apar cu „not exported”;
   - id-urile necunoscute dispar.
7. Codul comun (hook-uri, `openFileAt`, `UsedInSection`, `FileLinkRow`) stă în `shared/`, pentru că îl folosesc și `diagram-editor`, și `document-editor`.

## Fișiere

- `core`:
  - `schemas/diagram.schema.ts` (`link`);
  - `types/search.types.ts` (`IndexedFile`, `Backlink`);
  - `types/ipc.types.ts` și `archon-api.types.ts`;
  - `ipc/ipc-client.ts`.
- `electron`:
  - `migrations/003_node_links.ts`;
  - `repositories/links.repo.ts` (+ test);
  - `diagrams.repo.ts`, `index-service.ts`, `ipc/db.handler.ts`, `preload.ts`.
- `shared`:
  - `hooks/useFileLinks.ts` (+ test);
  - `utils/open-file.ts`;
  - `components/links/` (`FileLinkRow`, `UsedInSection`).
- `diagram-editor`:
  - `links/` (`node-links.ts`, `NodeLinksProvider.tsx`, `zoom-in.ts` + test);
  - `hooks/useZoomIn.ts`;
  - `components/nodes/NodeLinkBadge.tsx`, `components/properties/LinkField.tsx`, `components/canvas/UpLinks.tsx`;
  - meniul nodului și dublu-click în `useCanvasContextMenu` / `useCanvasInteractions`;
  - testul `components/tests/node-links.test.tsx`.
- `document-editor`: `components/LinkedDiagrams.tsx`, plus `DocumentInspector.tsx`.
- `html-export`:
  - `collect/site-links.ts`, plus `site-model.ts` și `collect-site.ts`;
  - `viewer/links.js`;
  - panoul de nod, vederea diagramei și cea a documentului din viewer.
- `search/utils/open-result.ts` folosește `openFileAt`.

## Pași

1. Schema, tipurile, IPC-ul și migrația 003, plus `links.repo` cu teste (rezolvare, ordine, fișier mutat, legătură ștearsă).
2. `index:updated` și hook-urile din `shared`, plus test (invalidare la eveniment).
3. Iconița, câmpul LINK, meniul nodului, dublu-click, „Used in” și „↑”.
4. Zoom-ul C4: `zoom-in.ts` (test pur) și `useZoomIn`.
5. Inspectorul documentelor.
6. Exportul HTML: model, colectare și viewer, cu teste în jsdom (OPENS, dublu-click, „Used in”, fișier neexportat).
7. Verificare manuală într-o instanță de dev izolată (vezi notele).

## Criterii de acceptare

- Un nod se leagă de un fișier ales în paletă; legătura e un pas de undo și se salvează în `.ardiag`.
- Dublu-click pe nod, click pe iconiță și „Open linked file” deschid fișierul. O legătură spre un fișier șters e marcată și o spune.
- O diagramă nu se poate lega de ea însăși.
- „Used in” arată nodurile și documentele care trimit spre fișier și se actualizează după salvare, fără redeschidere.
- „Create container diagram” creează nivelul următor lângă diagramă, îl leagă și îl deschide; „↑” duce înapoi la nod, selectat.
- Documentele arată diagramele legate după titlu.
- În pagina HTML, legăturile funcționează între fișierele exportate, iar cele spre fișiere neexportate sunt doar numite.
- `npm run typecheck && npm run lint && npm test && npm run test:main && npx electron-vite build` trec.

## Commit

`feat(diagram-editor): node links to files and c4 zoom in`

## În afara scopului

- Legătura spre un **nod** anume din altă diagramă (deocamdată doar spre fișier).
- Nivelul „Code” din C4 (component → diagramă de clase).
- Model comun între diagrame (același element în mai multe diagrame).
- Regenerarea id-ului la o copie făcută din afara aplicației (copia are id-ul `id@cale` în index).

## Note de implementare

- Prima poziție a iconiței (colțul din dreapta-sus) acoperea colțul de redimensionare al nodului selectat. Am mutat-o pe marginea de sus, la 14 px de dreapta.
- **Verificat într-o instanță de dev izolată:**
  - legare;
  - dublu-click spre runbook („Used in” apare în document);
  - „Create container diagram” pe un sistem C4 cu trei vecini (granița, containerul de pornire, vecinii și relațiile apar corect);
  - „↑” înapoi la nodul selectat;
  - exportul HTML al workspace-ului (~230 ms, 0 eșecuri), cu OPENS, dublu-click și „Used in” în pagină.
- La pornire, cât indexul încă rulează, o legătură spre un fișier neindexat încă poate apărea ruptă pentru scurt timp. `index:updated` o corectează la sfârșitul sync-ului.
