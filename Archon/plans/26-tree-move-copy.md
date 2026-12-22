# 26 — Mutare, copiere și duplicare în arbore

## Scop

Arborele din sidebar se poartă ca explorer-ul unui editor de fișiere. Pe lângă New, Rename și Delete, care existau, se poate schimba locul unui fișier sau folder:

- **drag & drop** într-un folder sau în rădăcina workspace-ului („scos din folder”);
- **Cut / Copy / Paste** din tastatură și din meniul de click dreapta;
- **Duplicate**, o copie lângă original.

## Situația actuală (înainte)

- Main avea deja `moveEntry` (`entries.ts`) și canalul `fs:move`: refuză un folder mutat în el însuși și nu suprascrie un nume ocupat.
  `useFileActions().move` muta și tab-urile deschise (`renameTabPath`), dar nimic din interfață nu-l apela.
- Copierea nu exista. Fiecare `.ardoc` / `.ardiag` are un `id` intern, iar `files.id` e cheia indexului SQLite: o copie cu același `id` s-ar ciocni în index.
- Legăturile document → diagramă (`doc_links`) merg după `id`, nu după cale: o mutare nu strică nimic.

## Decizii

1. **Drag & drop HTML5 nativ**, fără bibliotecă. Tipul de date e `application/x-archon-entry`, pe care editoarele îl ignoră: un rând lăsat peste un document nu inserează text.
2. **Unde ajunge un drop:** pe un folder, în el; pe un fișier, în folderul acelui fișier; pe zona goală de sub rânduri sau pe banda de rădăcină, în rădăcină.
3. **Banda de rădăcină înlocuiește butoanele New cât timp tragi**, la aceeași înălțime. Arborele nu se mișcă sub cursor, iar rădăcina rămâne la îndemână și când arborele e lung.
4. **Ctrl (sau Alt/Option pe macOS) ținut la drop copiază** în loc să mute.
5. **Ce e refuzat** (`transfer-rules.ts`): un folder în el însuși sau în subfolderele lui; o mutare în folderul în care elementul e deja. Locul refuzat nu acceptă drop-ul, deci cursorul arată „interzis”. Copierea în propriul folder e permisă: e un duplicat.
6. **Clipboard-ul e intern** (`workspace.store.clipboard`), nu cel al sistemului. Rândul tăiat apare estompat. Un element copiat se poate lipi de mai multe ori; unul tăiat se golește după mutare. Esc anulează.
7. **Copia primește identitate nouă:** `id`, `created` și `lastModified` noi, restul JSON-ului rămâne neschimbat. Un fișier stricat (nu e JSON cu `id`) se copiază octet cu octet. Un folder se copiază recursiv, fără fișiere ascunse și fără symlink-uri, ca în arbore. Un folder copiat pe jumătate se șterge la eroare.
8. **Nume la coliziune:** `<nume> copy`, apoi `<nume> copy 2`; copia unei copii nu adaugă încă un „copy”. O mutare peste un nume ocupat rămâne refuzată (`ALREADY_EXISTS`): nimic nu se suprascrie.
9. **Înainte de mutare (și de rename) se salvează tab-urile cu modificări** din calea mutată (`saveTab`). Altfel un autosave întârziat ar scrie la vechea cale.

## Fișiere

- `electron/modules/file-system/copy.ts` (nou): `copyEntry`, `copyName`.
- `electron/modules/file-system/entries.ts`: `resolveEntry` exportat.
- `electron/modules/ipc/fs.handler.ts`, `electron/preload.ts`, `src/core/types/ipc.types.ts`, `src/core/types/archon-api.types.ts`, `src/core/ipc/ipc-client.ts`: canalul `fs:copy`.
- `src/store/workspace.store.ts`: `clipboard`, urmărit de `remapPaths` / `forgetPaths`.
- `src/core/constants/shortcuts.ts`: `tree.cut`, `tree.copy`, `tree.paste`, `tree.duplicate`, `tree.cancel`.
- `src/modules/workspace/`:
  - `utils/transfer-rules.ts` (nou), `hooks/useTreeDrag.ts` (nou), `hooks/useTreeTransfer.ts` (nou), `components/RootDropZone.tsx` (nou);
  - `hooks/useFileActions.ts`: `move` / `copy` / `duplicate` cu toast, salvare înainte de mutare;
  - `hooks/useTreeKeyboard.ts`, `components/FileTree.tsx`, `components/FileTreeNode.tsx`, `components/WorkspaceSidebar.tsx`, `utils/tree-menu-items.ts`.

## Criterii de acceptare

- Un fișier tras pe un folder ajunge în el; tras pe banda de rădăcină sau pe zona goală, ajunge în rădăcină.
- Folderul țintă e evidențiat în timpul tragerii, rândul tras e estompat, iar un folder închis se deschide după ~600ms de hover.
- Un folder nu poate fi lăsat în el însuși sau într-un subfolder; un element nu poate fi lăsat în folderul în care e deja.
- Ctrl+X / Ctrl+V mută, Ctrl+C / Ctrl+V copiază, Ctrl+D duplică, Esc anulează. Toate apar în `Ctrl+/` și în meniul de click dreapta.
- Click dreapta pe zona goală: New document / New diagram… / New folder / Paste, toate în rădăcină.
- Un tab deschis urmează fișierul mutat; modificările nesalvate se scriu înainte de mutare.
- O copie are `id` nou, inclusiv fiecare fișier dintr-un folder copiat.

## Commit

`feat(workspace): move, copy and duplicate in the file tree`

## În afara scopului

- Selecția multiplă (Ctrl/Shift+click) și operații pe mai multe elemente deodată.
- Undo pentru operațiile pe fișiere (ștergerea merge deja la coș).
- Import prin tragere din managerul de fișiere al sistemului; tragere în afara aplicației.
- Ordine manuală în folder: arborele rămâne sortat alfabetic, cu folderele primele.
