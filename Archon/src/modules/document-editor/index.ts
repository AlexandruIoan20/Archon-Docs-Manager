import type { EditorContribution } from '@/core/types'
import { DocumentEditor } from './components/DocumentEditor'
import { DocumentInspector } from './components/DocumentInspector'
import { DocumentStatusItems } from './components/DocumentStatusItems'
import { Toolbar } from './components/Toolbar'

/** The `.ardoc` editor, registered in `App.tsx`. */
export const documentEditorContribution: EditorContribution = {
  kind: 'ardoc',
  Editor: DocumentEditor,
  Toolbar,
  Inspector: DocumentInspector,
  StatusItems: DocumentStatusItems
}

export { documentToHtml, DOCUMENT_PROSE_CSS } from './utils/document-html'
