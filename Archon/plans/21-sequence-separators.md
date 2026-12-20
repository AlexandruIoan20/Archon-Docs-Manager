# 21 — Sequence diagram: separatori de sincronizare și secțiuni

## Scop
Două elemente noi pentru diagramele `sequence` (engine `react-flow`):

1. **Separator orizontal de sincronizare** (`seq-sync`): o bară orizontală peste lifeline-uri.
   Marchează punctul în care fluxul **așteaptă terminarea a două (sau mai multe) acțiuni paralele** înainte să continue (un „join”).
2. **Separator vertical de secțiune** (`seq-section`): o linie verticală care împarte diagrama în secțiuni.
   **Fiecare secțiune are un titlu**, afișat sus.

Ambele sunt noduri React Flow obișnuite. Primesc undo/redo, copy/paste, autosave, export PNG/SVG/PDF și selecție fără cod nou.

## Decizii de model

### Separatorul de sincronizare
- Nod `seq-sync`, dimensiune implicită **360×20**. Bara vizibilă are 4px, centrată vertical. Restul înălțimii e zonă de click.
- Se redimensionează **doar pe orizontală**, ca să acopere exact lifeline-urile implicate.
- `data.label` e opțional. Se afișează mic, mono, în dreapta barei (ex.: „await all”, „join”).
  Gol implicit: bara se înțelege și singură.
- **Fără handle-uri de muchie.** Un mesaj nu pleacă dintr-un separator.

### Separatorul de secțiune
- Nod `seq-section`, dimensiune implicită **24×480**: o linie verticală punctată de 1.5px, centrată, cu restul lățimii ca zonă de click.
- Se redimensionează **doar pe verticală**.
- **Titlul aparține secțiunii din dreapta separatorului.** `data.label` se afișează sus, ancorat la stânga liniei, într-un chip (12px 600, `--text2`, fundal `--surface`).
  Așa, N separatori = N secțiuni, fiecare cu titlu. Prima secțiune a diagramei primește titlu punând un separator la marginea stângă.
- Un separator nou primește titlul `Section N`, cu N = numărul de separatori de secțiune + 1. Titlul se poate edita imediat din Properties.
- Stă sub celelalte noduri (`zIndex: -1`), ca și `c4-boundary`: lifeline-urile și mesajele rămân deasupra și clickabile.
- **Fără handle-uri de muchie.**

> **Alternativă respinsă:** secțiunea ca bandă (dreptunghi cu titlu și margini punctate, ca `c4-boundary`).
> Ar fi fost mai „corect” semantic, dar cererea e explicit de *separatori*. O bandă cere și ca benzile vecine să se lipească una de alta, ceea ce aduce logică de snapping în plus.

## Dependențe
- Planurile 14 (noduri), 15 (unelte), 16 (properties), 17 (catalog).
- Independent de planurile 22 și 23. Dacă 22 intră primul, cele două tipuri noi trebuie excluse din „Shrink to fit / largest” (vezi pasul 9).

## Fișiere

### Schema și tipuri
- `src/core/schemas/diagram.schema.ts`: `DIAGRAM_NODE_TYPES` primește `'seq-sync'` și `'seq-section'`.
  Fără câmpuri noi în `data`: se folosesc `label` și `color`. Dimensiunea stă în `width` / `height` pe nod, ca la shape-uri.
- `formats/ardiag.schema.json`: enum-ul de tipuri de nod. Acolo lipsesc deja și tipurile C4, așa că le adăugăm pe toate.
  Documentăm și `width` / `height` pe nod.

### Constante
- `src/modules/diagram-editor/constants/node-kinds.ts`:
  - `NodeKind.shape` primește `'sync' | 'section'`;
  - intrări noi în `NODE_KINDS`:
    - `seq-sync` → label „Sync bar”, icon `minus` (sau unul nou în `icon-paths.ts`), culoare `NODE_COLORS.neutral`, size `{360, 20}`;
    - `seq-section` → label „Section”, icon `columns`/`split` (nou), neutral, size `{24, 480}`.
  - helper `isSequenceSeparator(type)`.
- `src/modules/diagram-editor/constants/tools.ts`:
  - `PlaceableKind` primește cele două tipuri;
  - `SEQUENCE_KINDS = [...PLACEABLE_KINDS, 'seq-sync', 'seq-section']`;
  - `placeableKinds(type)` întoarce `SEQUENCE_KINDS` pentru `type === 'sequence'`.
- `src/modules/diagram-editor/constants/diagram-starters.ts`: starter-ul `sequence` rămâne cu cele două lifeline-uri.
  Opțional: o secțiune „Detection” la stânga lor. `StarterNode` trebuie atunci să accepte poziție și dimensiune; dacă e prea invaziv, se amână.
- `src/modules/diagram-editor/constants/diagram-sketches.ts`: schița `sequence` primește o bară scurtă orizontală. Doar cosmetic, opțional.

### Componente
- `src/modules/diagram-editor/components/nodes/SequenceSyncNode.tsx`:
  - `NodeResizeControl` doar pe `left` și `right` (variant `line`), vizibil când nodul e selectat;
  - bara este `<div className="ar-seq-sync-bar">`, cu culoarea din `nodeColor(type, data.color)`, plus eticheta opțională;
  - `NodeSelectionChrome` pentru badge și ștergere, ca la celelalte noduri.
- `src/modules/diagram-editor/components/nodes/SequenceSectionNode.tsx`:
  - `NodeResizeControl` doar pe `top` și `bottom`;
  - linia punctată și chip-ul de titlu (`data.label || 'Untitled section'`, cu stil atenuat când e gol).
  - Dublu-click pe chip → focus pe câmpul „Title” din Properties, prin mecanismul existent (`useFocusRequest`), dacă acoperă cazul. Altfel se amână.
- `src/modules/diagram-editor/components/nodes/index.ts`: înregistrare în `NODE_TYPES`.
- `src/modules/diagram-editor/styles/sequence.css` (nou, importat în `DiagramCanvas.tsx`):
  - `.ar-seq-sync`, `.ar-seq-sync-bar` (4px, radius 2);
  - `.ar-seq-section`, `.ar-seq-section-line` (`border-left: 1.5px dashed`), `.ar-seq-section-title`.
  - Doar tokenuri de temă. Culoarea vine prin `--node-color`.

### Logică existentă de ajustat
- `utils/node-factory.ts`:
  - `isResizable` include cele două tipuri, ca dimensiunea să ajungă în fișier;
  - `createNode` pune `zIndex: -1` pentru `seq-section` și titlul implicit `Section N`;
  - `seq-sync` pornește cu `label: ''`.
- `utils/auto-layout.ts → arrangeable`: exclude separatorii, ca `c4-boundary`.
- `utils/align.ts` / `store/layout-edits.ts`: separatorii **rămân** în align/distribute. Aliniatul barelor sub lifeline-uri e util.
- `hooks/useCanvasInteractions.ts` și unealta connect: un click pe separator cu connect activ nu pornește o muchie. Verificăm unde se alege `connectFrom` și ignorăm `isSequenceSeparator`.
- `utils/canvas-menu-items.ts`: „Change type” nu oferă separatorii și nu e oferit pe ei.
  Singura conversie care ar avea sens e între cei doi separatori, iar dimensiunile nu se potrivesc.
- `components/properties/NodeProperties.tsx`:
  - pentru separatori, câmpul de nume devine „Title” (secțiune) sau „Label” (sync);
  - se ascund subtitle, tags, retry și external; rămân culoarea, descrierea și ștergerea.
  - Funcția `subtitleLabel` întoarce `null` pentru ambele.
- `components/canvas/CanvasMinimap.tsx`: separatorii apar ca nod neutru subțire. Funcționează deja prin `nodeColor`; doar verificăm.
- `export/export-mermaid.ts` și `export/xmi/*`: sequence nu are serializare XMI.
  Dacă exportul Mermaid tratează nodurile generic, separatorii trebuie săriți. Varianta ideală: `seq-sync` → `par … and … end` nu se poate deduce fără mesaje, așa că îi sărim.

## Pași
1. Schema (`DIAGRAM_NODE_TYPES`) și JSON schema, plus un test că un `.ardiag` cu `seq-sync` / `seq-section` se parsează și trece round-trip prin `fileToGraph` / `graphToFile` cu `width` / `height` păstrate.
2. `NODE_KINDS`, `isSequenceSeparator`, icon-urile noi.
3. `SequenceSyncNode`, `SequenceSectionNode`, CSS și înregistrarea în `NODE_TYPES`.
   Verificare vizuală în skin-urile `card`, `outline` și `solid`. Separatorii nu au skin, dar trebuie să arate bine pe ambele teme.
4. `tools.ts`: `SEQUENCE_KINDS` și `placeableKinds`. Verificăm că meniul Add node dintr-o diagramă `sequence` le arată, iar într-un flowchart nu.
5. `node-factory`: dimensiune în fișier, `zIndex`, titlu implicit numerotat.
6. Excluderi: `arrangeable`, connect, „Change type”.
7. Properties panel adaptat.
8. Export: imagine (vizual), Mermaid (sărit), test că exportul nu aruncă excepții.
9. Dacă planul 22 e deja implementat: separatorii nu participă la „Shrink to fit / largest”. Au dimensiune de layout, nu de text.
10. Teste:
    - `nodes.test.tsx`: sync-ul randează bara și eticheta, iar secțiunea randează titlul; niciunul nu are `.react-flow__handle`;
    - `node-factory.test.ts`: secțiunile primesc `Section 1`, `Section 2`…, `zIndex: -1` și dimensiunea implicită;
    - `auto-layout.test.ts`: separatorii nu se mută la Arrange;
    - `tools.test.tsx`: lista Add node pentru `sequence`;
    - `canvas-menus.test.tsx`: „Change type” lipsește pe separator.

## Criterii de acceptare
- Într-o diagramă sequence se poate pune o bară de sincronizare sub două mesaje paralele, se poate lăți peste lifeline-uri și se poate eticheta „await all”.
- Diagrama se poate împărți în 2–3 secțiuni cu titluri. Titlurile se văd sus, iar lifeline-urile din secțiune rămân clickabile peste linie.
- Separatorii nu primesc muchii, nu se mută la Arrange și se salvează și se redeschid identic (poziție, dimensiune, titlu).
- Export PNG/SVG îi include. Undo/redo merge pe plasare, resize și redenumire.

## Commit
`feat(diagram-editor): sequence sync bars and titled section separators`

## În afara scopului
- Fragmente combinate UML complete (`par`, `alt`, `loop` cu operanzi).
- Detecția automată a mesajelor „paralele” de deasupra barei.
- Separatori în diagramele `engine: 'mermaid'`: acolo utilizatorul scrie `par` / `rect` direct în sursă.
- Întinderea automată a secțiunilor pe toată înălțimea diagramei. Ar putea veni ca o comandă „Stretch sections” într-un plan ulterior.
