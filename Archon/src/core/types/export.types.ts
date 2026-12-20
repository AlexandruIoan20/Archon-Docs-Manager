/** The files an export writes: a diagram (plan 19) or the workspace viewer (plan 24). */
export type ExportExtension = 'png' | 'svg' | 'pdf' | 'xmi' | 'html'

/** What the Export menu of one diagram offers. */
export type DiagramExportExtension = Exclude<ExportExtension, 'html'>

export interface ExportSaveRequest {
  /** File name without extension, e.g. the diagram title. */
  defaultName: string
  extension: Exclude<ExportExtension, 'pdf'>
  /** Bytes for PNG, text for SVG, XMI and HTML. */
  data: Uint8Array | string
}

export interface ExportPdfRequest {
  defaultName: string
  /** A standalone SVG document; the PDF has one page of its size. */
  svg: string
  /** Size of the SVG in CSS pixels. */
  width: number
  height: number
}

/** Main picks the path in the native save dialog; the renderer never does. */
export type ExportSaveResult = { path: string } | { canceled: true }
