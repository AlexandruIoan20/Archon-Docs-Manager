# 22 — Forme redimensionabile, „Shrink to fit” și „Shrink to largest”

## Scop
1. **Toate formele din diagrame devin redimensionabile.** Până acum erau doar `shape-*`, `text` și `c4-boundary`; acum se adaugă nodurile SOAR, `element`, `decision` și nodurile C4.
   Dimensiunea aleasă se salvează în fișier.
2. **Shrink to fit**: fiecare formă primește exact dimensiunea textului ei, plus un padding mic.
3. **Shrink to largest**: se caută cel mai mare text din diagramă. Toate formele primesc dimensiunea în care ar încăpea acel text, plus padding.

Ambele comenzi se aplică pe **selecție** (2+ noduri) sau, fără selecție, pe **toată diagrama**, la fel ca Arrange.
Fiecare e **un singur pas de undo** și se termină cu un toast „… — Ctrl+Z to undo”.

> Interpretare: „diagramele trebuie să fie resizable” = formele (nodurile) din diagramă, nu scalarea întregii diagrame.
> Zoom-ul există deja pentru diagramă ca întreg.

## Situația actuală (relevant)
- `utils/node-factory.ts → isResizable`: doar free-form + `c4-boundary` primesc `width` / `height` în fișier.
- `styles/nodes.css`: `.ar-node` are `width: 176px; height: 64px` fixe, iar diamantul are `100px`. `styles/c4.css` are 220×128 și 200×156.
- `utils/node-rect.ts → nodeRect`: folosește deja `measured → node.width → kind.size`. Align, smart guides și edge-handles merg deci cu dimensiuni variabile.
- `store/diagram.store.ts → onNodesChange`: un resize (`dimensions` cu `resizing`) e deja un gest cu un singur pas de undo.
- `utils/graph-mapping.ts`: păstrează `width` / `height` (scoate doar `measured`, `resizing`…), iar schema e `looseObject`. Nu trebuie migrare.
- Titlul și subtitlul sunt `nowrap` + `ellipsis`. Descrierea C4 se rupe pe mai multe rânduri.

## Partea A — Resize pentru toate nodurile

### Fișiere
- `utils/node-factory.ts`:
  - `isResizable` întoarce `true` pentru toate tipurile;
  - `createNode` pune mereu `width` / `height` din `kind.size`.
  - Fișierele vechi fără dimensiuni cad pe `kind.size`, prin CSS și `nodeRect`.
- `constants/node-kinds.ts`: `NodeKind.minSize` (ex.: rect 96×40, diamant 64×64, C4 140×80, persoană 140×120, text 40×20).
- `components/nodes/NodeResizeChrome.tsx` (nou): un wrapper subțire peste `NodeResizer`, cu `minWidth` / `minHeight` din `kind.minSize` și clasele `ar-resize-line` / `ar-resize-handle` deja existente.
  Îl folosesc `BaseNode`, `C4Node`, `ShapeNode` și `C4BoundaryNode`, ca să nu repetăm configurația.
  - `decision`: `keepAspectRatio` cu Shift, comportamentul implicit din React Flow. Fără constrângere implicită.
- `components/nodes/NodeSelectionChrome.tsx`: cele 6 handle-uri **vizuale** din plan 14 se înlocuiesc cu handle-urile reale de resize. Altfel apar două seturi suprapuse.
  Inelul de selecție și badge-ul rămân.
- `styles/nodes.css` / `styles/c4.css`: `.ar-node`, `.ar-node--diamond` și `.ar-c4--*` devin `width: 100%; height: 100%`.
  Dimensiunea vine din wrapper-ul React Flow (`style.width/height` setat din `node.width/height`). Pentru noduri fără dimensiune, fallback-ul se face în `fileToGraph`: completăm `width` / `height` din `kind.size` la încărcare.
  - Varianta aleasă: completarea în `fileToGraph`. E mai simplă decât fallback în CSS. Efect secundar: la prima salvare, fișierele vechi primesc dimensiunile. E acceptabil, iar valorile sunt identice cu cele vizuale.
- `components/nodes/NodeHandles.tsx` / `node-chrome.css`: handle-urile de muchie sunt poziționate procentual pe laturi. Verificăm că rămân pe mijlocul laturilor la orice dimensiune.

### Pași A
1. `minSize` în `NODE_KINDS`, plus `NodeResizeChrome`.
2. CSS 100% și completarea dimensiunilor în `fileToGraph`, cu test round-trip.
3. Resize în `BaseNode` și `C4Node`; `ShapeNode` și `C4BoundaryNode` migrează la `NodeResizeChrome`.
4. Curățarea handle-urilor vizuale duplicate din `NodeSelectionChrome`.
5. Verificare manuală: resize pe card / outline / solid, pe diamant și pe persoana C4 (capul rămâne centrat deasupra), pe cilindru (SVG-ul se întinde, `vector-effect` păstrează stroke-ul). Muchiile urmăresc handle-urile.

## Partea B — Măsurarea textului

### Abordare
O funcție pură care, pentru un nod, întoarce **dimensiunea conținutului** (`contentSize`): cutia minimă în care încape textul, fără chrome-ul formei.
O a doua funcție pură transformă un `contentSize` în **dimensiunea nodului** (`boxFor(kind, content)`), adăugând chrome-ul specific tipului: iconiță, rail, padding, geometria diamantului, capul persoanei.

Separarea asta face „Shrink to largest” corect pentru forme diferite: cel mai mare *text* se aplică fiecărei forme prin propriul ei `boxFor`. Un diamant primește diamantul în care încape textul, nu dreptunghiul altui nod.

Măsurarea folosește `CanvasRenderingContext2D.measureText`, cu aceleași fonturi ca CSS-ul (`Inter Variable`, greutăți și mărimi din `nodes.css` / `c4.css`).
- E rapidă (fără reflow), deterministă și testabilă: măsurătorul se injectează, iar în teste se folosește unul fals (ex.: `chars × 7px`).
- Fonturile se încarcă local (`@fontsource-variable/inter`). Înainte de prima măsurare se așteaptă `document.fonts.ready`.
- **Alternativă respinsă:** un nod ascuns în DOM cu `width: max-content`. E mai fidel pentru CSS complex, dar lent pe 300 de noduri și dă 0 în jsdom.

### Fișiere
- `src/modules/diagram-editor/utils/text-metrics.ts` (nou):
  - `type MeasureText = (text: string, font: string) => number`;
  - `createCanvasMeasurer(): MeasureText`, cu un canvas off-screen și cache pe `font + text`;
  - `lineHeight(fontSize, ratio)`.
- `src/modules/diagram-editor/utils/node-fit.ts` (nou):
  - `FIT_PADDING = { x: 12, y: 8 }`: padding-ul „mic” din cerință, într-un singur loc;
  - `contentSize(node, measure): Size` pe tip:
    - **SOAR / element**: `max(w(title, 600 13px), w(subtitle, 11px))` × (13·1.3 + [11·1.35 dacă există subtitle]);
    - **C4**: lățimea = `max(name, typeLine, cel mai lung cuvânt din description)`. Descrierea se rupe greedy la `C4_TEXT_MAX = 260px` (aceeași valoare ca `max-width` în CSS), iar înălțimea = rânduri × line-height;
    - **shape / text**: `label` la `data.fontSize ?? 13`, posibil pe mai multe rânduri dacă există `\n`;
    - **c4-boundary** și separatorii din plan 21: `null` (nu se potrivesc pe text, sunt containere sau linii).
  - `boxFor(type, content): Size`:
    - **rect SOAR**: `pad.x + 28 (icon) + 10 (gap) + content.w + pad.x` × `max(28, content.h) + 2·pad.y`. Rail-ul de 3px intră în `pad.x`;
    - **diamant**: un dreptunghi w×h înscris într-un romb cere rombul `2w × 2h`. Iconița e deasupra textului, deci `content.h += 13 + 2`;
    - **C4 rect / cilindru**: + padding; cilindrul + 2×8% pe verticală (elipsele); persoana + înălțimea capului (56px din CSS);
    - **shape-ellipse**: elipsa care circumscrie dreptunghiul → `w·√2 × h·√2`;
    - **text**: doar padding-ul.
    - Rezultatul se rotunjește în sus la pixel și se limitează la `minSize`.
- Constantele (28, 10, 56, line-height) se mută din „numere magice” CSS în `constants/node-metrics.ts`, folosite și de CSS prin variabile.
  Așa, calculul și desenul nu se pot desincroniza fără să observăm.

## Partea C — Comenzile

### Fișiere
- `store/layout-edits.ts`, acțiuni noi:
  - `shrinkToFit(measure): number`: pentru fiecare nod țintă, `size = boxFor(type, contentSize(node))`;
  - `shrinkToLargest(measure): number`:
    - `content = { w: max(content.w), h: max(content.h) }` peste ținte (lățimea și înălțimea maxime pot veni din noduri diferite: textul cel mai lung vs. descrierea cea mai înaltă; e ce cere „să încapă acel text”, deci luăm maximul pe fiecare axă);
    - apoi `size = boxFor(type, content)` pentru fiecare țintă.
  - Ținta: nodurile selectate (dacă sunt 2+; pentru `shrinkToFit` ajunge 1), altfel toate. Se exclud cele cu `contentSize === null`.
  - **Poziția se ajustează ca centrul să rămână pe loc.** Muchiile și alinierile existente nu sar.
    (Alternativa „colțul stânga-sus fix” strică alinierile pe centru făcute cu Align.)
  - Totul într-un singur `edit(state, { nodes })`; nu se face nimic dacă nicio dimensiune nu se schimbă. Întoarce numărul de noduri modificate.
- `store/diagram-state.ts`: semnăturile în `LayoutEdits`.
- `hooks/useLayoutCommands.ts`:
  - `shrinkToFit()` / `shrinkToLargest()` cu toast-urile „Shapes fitted to their text — Ctrl+Z to undo” / „Shapes sized to the largest text — Ctrl+Z to undo” și „Nothing to resize” când nu există ținte;
  - măsurătorul se creează o dată (`useMemo(createCanvasMeasurer)`) și se așteaptă `document.fonts.ready`.
- `constants/layout-commands.ts`: `SIZE_COMMANDS: LayoutCommand<'fit' | 'largest'>[]`, cu iconițe noi `shrink` / `equalize` în `icon-paths.ts`.
- Unde apar comenzile:
  - `components/toolbar/ArrangeMenu.tsx`: separator + cele două comenzi;
  - `utils/canvas-menu-items.ts`: în meniul de nod („Size ▸ Shrink to fit / Shrink to largest”) și în meniul canvas-ului (pe toată diagrama);
  - `components/properties/MultiSelectionProperties.tsx`: două butoane lângă align/distribute.
- `src/core/constants/shortcuts.ts`: `diagram.size.fit` (ex.: `Mod+Alt+F`) și `diagram.size.largest` (`Mod+Alt+L`). Coliziunile se verifică în registrul existent.

## Pași (ordine de commit-uri)
1. **Partea A**, commit separat: `feat(diagram-editor): resize every node kind`.
2. `text-metrics.ts` + `node-metrics.ts` + teste cu măsurător fals.
3. `node-fit.ts` (`contentSize`, `boxFor`) + teste pe fiecare formă:
   - text lung → nod mai lat;
   - text scurt → nod la `minSize`;
   - descrierea C4 → mai multe rânduri;
   - diamant ≈ 2×.
4. Acțiunile din store + teste:
   - un singur pas de undo;
   - centrul păstrat;
   - ținta = selecția sau toată diagrama;
   - `c4-boundary` neatins;
   - „largest” dă aceeași dimensiune tuturor nodurilor de același tip.
5. `useLayoutCommands`, meniuri, panel, shortcut-uri + teste UI (`canvas-menus.test.tsx`, `PropertiesPanel.test.tsx`).
6. Verificare manuală pe `phishing-triage` și pe o diagramă C4: după „Shrink to fit” niciun text nu mai are ellipsis; după „Shrink to largest” toate dreptunghiurile au aceeași dimensiune.

## Criterii de acceptare
- Orice nod se poate redimensiona din colțuri și laturi, cu limite minime rezonabile. Dimensiunea se salvează și se redeschide identic.
- Fișierele vechi se deschid neschimbat vizual.
- „Shrink to fit”: niciun titlu, subtitlu sau nume C4 nu mai e trunchiat, iar spațiul gol din jurul textului e doar padding-ul (±1px).
- „Shrink to largest”: toate formele țintă au dimensiunea necesară celui mai mare text; formele de același tip sunt identice.
- Ambele comenzi: un singur Ctrl+Z le anulează complet; centrul nodurilor nu se mișcă.
- Performanță: ambele comenzi pe 300 de noduri < 50ms (măsurătorul are cache).

## Commit
1. `feat(diagram-editor): resize every node kind`
2. `feat(diagram-editor): shrink to fit and shrink to largest`

## În afara scopului
- Text pe mai multe rânduri pentru titlu și subtitlu (word-wrap). Rămâne `nowrap` + ellipsis la resize manual.
- Auto-resize continuu la editarea textului. Comenzile sunt explicite.
- Resize simultan al mai multor noduri cu mouse-ul (multi-resize).
- Scalarea întregii diagrame.
