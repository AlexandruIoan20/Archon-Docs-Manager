import variablesCss from '@/styles/variables.css?raw'
import darkCss from '@/styles/themes/dark.css?raw'

/** Every custom property the app defines (both themes define the same names). */
export function tokenNames(css: string = `${variablesCss}\n${darkCss}`): string[] {
  return [...new Set(css.match(/--[a-z0-9-]+(?=\s*:)/gi) ?? [])]
}

/**
 * The tokens as they are right now (theme, accent), resolved by the browser,
 * as one `:root` rule for the exported page.
 */
export function themeCss(root: HTMLElement = document.documentElement): string {
  const style = getComputedStyle(root)
  const declarations = tokenNames()
    .map((name) => [name, style.getPropertyValue(name).trim()] as const)
    .filter(([, value]) => value !== '')
    .map(([name, value]) => `  ${name}: ${value};`)
  return `:root {\n${declarations.join('\n')}\n}\n`
}

/** `dark` or `light`, as `apply-theme` set it on the root. */
export function activeTheme(root: HTMLElement = document.documentElement): 'dark' | 'light' {
  return root.dataset.theme === 'light' ? 'light' : 'dark'
}
