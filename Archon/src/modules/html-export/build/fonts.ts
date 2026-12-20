import interUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?inline'
import monoUrl from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2?inline'

/**
 * The app's two fonts, embedded once for the whole page (diagrams are
 * captured without them). Latin subset only: the page stays small, and the
 * font stacks fall back to system fonts for other scripts.
 */
export const FONTS_CSS = `@font-face {
  font-family: 'Inter Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 100 900;
  src: url(${interUrl}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-display: swap;
  font-weight: 400;
  src: url(${monoUrl}) format('woff2');
}
`
