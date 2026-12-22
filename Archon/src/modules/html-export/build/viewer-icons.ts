import { ICON_PATHS, type IconPath } from '@/shared/components/icons'

/** The app's glyphs the viewer draws, plus three it has no use for elsewhere. */
export const VIEWER_ICONS: Record<string, readonly IconPath[]> = {
  folder: ICON_PATHS.folder,
  file: ICON_PATHS.file,
  flow: ICON_PATHS.flow,
  chevD: ICON_PATHS.chevD,
  chevR: ICON_PATHS.chevR,
  close: ICON_PATHS.close,
  plus: ICON_PATHS.plus,
  search: ICON_PATHS.search,
  alert: ICON_PATHS.alert,
  link: ICON_PATHS.link,
  minus: ['M5 12h14'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  fit: [
    'M8 3H5a2 2 0 0 0-2 2v3',
    'M21 8V5a2 2 0 0 0-2-2h-3',
    'M3 16v3a2 2 0 0 0 2 2h3',
    'M16 21h3a2 2 0 0 0 2-2v-3'
  ]
}
