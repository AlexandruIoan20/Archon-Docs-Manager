# 23 — Minimap redimensionabil

## Scop
Minimap-ul din dreapta-jos al canvas-ului (acum fix, 120×80) devine **redimensionabil din colțul stânga-sus**.
Dimensiunea aleasă se păstrează între sesiuni.

## Referință design
- **Mâner:** 12×12 în colțul stânga-sus al minimap-ului (colțul liber; celelalte două laturi sunt lipite de marginile canvas-ului).
  - Invizibil implicit. Apare la hover pe minimap ca două linii diagonale scurte (`--text3`, 1px), ca un grip clasic.
  - Cursor `nwse-resize`.
- **În timpul drag-ului:** border `--accent-border` pe minimap. Lângă mâner, un tooltip mono 10px cu dimensiunea (`240 × 160`).
- **Dublu-click pe mâner** → revine la 120×80, la fel ca la panourile laterale (`resetPanelWidth`).
- **Limite:**
  - minim **120×80** (dimensiunea actuală);
  - maxim **480×320**, dar niciodată peste **40% din lățimea / înălțimea canvas-ului**, ca să nu acopere diagrama.
- **Raport de aspect:** liber. Cu Shift ținut, raportul se păstrează.
- **Accesibilitate:** mânerul e `role="separator"` cu `aria-label="Resize minimap"`, focusabil. Săgețile modifică dimensiunea cu 8px (Shift = 32px), iar Enter resetează.

## Situația actuală (relevant)
- `components/canvas/CanvasMinimap.tsx`: `<MiniMap style={{ width: 120, height: 80 }} … />`.
  În `@xyflow/react` 12, `MiniMap` citește `style.width` / `style.height` pentru dimensiunea SVG-ului și viewBox. O dimensiune dinamică în `style` e deci suficientă pentru randare.
- `MiniMap` își randează propriul `<Panel position="bottom-right">` și nu acceptă copii. Mânerul nu poate fi pus „înăuntru” prin API.
- `styles/react-flow.css → .ar-flow .ar-minimap`: `margin: 16px`.
- `components/canvas/CanvasOverlays.tsx`: ascunde minimap-ul sub `MINIMAP_MIN` (560×360) și oferă un toggle în `ZoomControls`. Hint-ul urcă sub `HINT_RAISE_BELOW` (640px).
- Persistența layout-ului: `AppSettings.layout` (`sidebar`, `inspector`), normalizat în `core/settings/normalize-settings.ts`, salvat cu debounce în `useLayoutPersistence`. `useNodeTypes` citește deja setări din modulul diagram-editor.

## Decizii
1. **Unde stă dimensiunea:** în **setările aplicației**, `layout.minimap: { width, height }`.
   E o preferință de interfață, ca lățimea panourilor, nu o proprietate a diagramei. Nu intră în `.ardiag` și nu produce modificări în git pentru documentație.
   (Alternativa „per diagramă” e respinsă: ar murdări fișierele la fiecare ajustare.)
2. **Cum se atașează mânerul:** un al doilea element, poziționat absolut în același colț al canvas-ului (`right: 16px; bottom: 16px`), cu aceleași dimensiuni ca minimap-ul.
   Are `pointer-events: none` pe tot, cu excepția mânerului din colțul stânga-sus. Se randează ca frate în `CanvasOverlays`, într-un `<Panel position="bottom-right">` propriu.
   - **Alternativă respinsă:** un minimap propriu de la zero. Ar fi pierdut pan și zoom pe minimap, gratis acum.
   - **Alternativă respinsă:** un portal în DOM-ul intern al `MiniMap`. E fragil la upgrade-uri.
3. **Clamp dinamic:** dimensiunea salvată e „cea dorită”, iar cea afișată e `clamp(dorită, min, min(max, 40% canvas))`.
   La micșorarea ferestrei, minimap-ul se micșorează temporar; la mărire revine la valoarea salvată. Același model ca `PanelPreference` vs `PanelState`.

## Dependențe
- Planurile 05 (layout persistat), 13 (canvas).
- Independent de 21 și 22.

## Fișiere
- `src/core/types/settings.types.ts`: `LayoutSettings.minimap: { width: number; height: number }`.
- `src/core/constants/layout.constants.ts`: `MINIMAP_SIZE = { default: {120, 80}, min: {120, 80}, max: {480, 320}, maxCanvasShare: 0.4 }`.
- `src/core/settings/normalize-settings.ts`: `normalizeLayout` acceptă `minimap`, cu fallback la implicit pentru valori lipsă sau invalide și clamp min/max.
  Test în `settings.test.ts` / testul de normalizare existent.
- `electron/modules/settings/settings.ts`: verificăm că valorile implicite din main includ `layout.minimap` (sau că normalizarea din renderer e singura sursă).
- `src/store/ui.store.ts`:
  - stare `minimap: { width, height }`, `setMinimapSize(size)`, `resetMinimapSize()`;
  - reutilizăm `panelResizing` (sau un `minimapResizing` analog), ca persistența să scrie doar la drop.
  - Hidratare în `main.tsx`, lângă `hydratePanels`.
- `src/shared/hooks/useLayoutPersistence.ts`: `toSettings` include `minimap`. Schimbarea dimensiunii declanșează salvarea cu același debounce, nu în timpul drag-ului.
- `src/modules/diagram-editor/utils/minimap-size.ts` (nou, pur):
  - `clampMinimapSize(desired, canvas): Size`;
  - `resizeFromTopLeft(start, pointerDelta, { keepRatio }): Size`, unde un delta negativ (stânga/sus) mărește.
- `src/modules/diagram-editor/hooks/useCornerResize.ts` (nou):
  - pointer events cu `setPointerCapture`; la `pointerdown` reține dimensiunea de start, la `pointermove` calculează cu `resizeFromTopLeft`, la `pointerup` închide gestul;
  - scalează delta-ul cu zoom-ul interfeței (`useUiZoom`) dacă evenimentele vin în px CSS nescalați. Se verifică la implementare;
  - tastatură: săgeți, Shift, Enter.
- `src/modules/diagram-editor/components/canvas/CanvasMinimap.tsx`: primește `size` și îl pune în `style`.
- `src/modules/diagram-editor/components/canvas/MinimapResizeHandle.tsx` (nou): `Panel` overlay + mânerul + tooltip-ul de dimensiune.
- `src/modules/diagram-editor/components/canvas/CanvasOverlays.tsx`:
  - citește dimensiunea dorită din `ui.store`, calculează `shown = clampMinimapSize(desired, { width, height })` și o dă ambelor componente;
  - logica `cramped` devine relativă: canvas-ul e „înghesuit” când `width < shown.width / 0.4` sau `height < shown.height / 0.4`, ori sub `MINIMAP_MIN`. Rezultatul e același la dimensiunea implicită.
- `src/modules/diagram-editor/utils/canvas-layout.ts`: `HINT_RAISE_BELOW` devine funcție de lățimea minimap-ului (hint-ul centrat nu trebuie să intre sub minimap-ul lățit): `hintRaised(canvasWidth, minimapWidth)`.
- `src/modules/diagram-editor/styles/react-flow.css`: `.ar-minimap-handle` (grip, hover, focus-visible ring), `.ar-minimap--resizing`.

## Pași
1. Tipuri + constante + normalizare + test.
2. `ui.store` (stare, setter cu clamp, reset, hidratare) + test în `ui.store.test.ts`.
3. Persistență în `useLayoutPersistence` + test (o singură scriere după drop).
4. `minimap-size.ts` + teste pure:
   - clamp la min/max/40%;
   - drag spre stânga-sus mărește;
   - Shift păstrează raportul.
5. `useCornerResize` + `MinimapResizeHandle` + legarea în `CanvasOverlays`.
6. Ajustarea `cramped` și a hint-ului; verificare la ferestre mici: toggle-ul din `ZoomControls` funcționează în continuare.
7. Verificare manuală:
   - pan și zoom pe minimap merg la orice dimensiune;
   - viewport-ul dreptunghiului e corect după resize;
   - dimensiunea se păstrează după restart;
   - ambele teme;
   - zoom UI 80% / 125%.
8. Test de componentă: tastele săgeți pe mâner schimbă dimensiunea; dublu-click resetează la 120×80.

## Criterii de acceptare
- Minimap-ul se poate mări și micșora trăgând de colțul stânga-sus, între 120×80 și 480×320, fără să depășească 40% din canvas.
- Dimensiunea se păstrează după închiderea aplicației și e aceeași în toate tab-urile de diagramă.
- Dublu-click pe mâner revine la 120×80; mânerul se poate folosi și din tastatură.
- Interacțiunile existente ale minimap-ului (pan, zoom, ascunderea pe canvas mic, toggle) nu regresează.
- Nu se scrie în `settings.json` în timpul drag-ului; se scrie o dată după drop.

## Commit
`feat(diagram-editor): resizable minimap`

## În afara scopului
- Mutarea minimap-ului în alt colț.
- Ascunderea sau afișarea permanentă a minimap-ului ca preferință separată.
- Minimap pentru preview-ul Mermaid.
