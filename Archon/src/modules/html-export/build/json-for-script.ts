/**
 * JSON that is safe inside `<script type="application/json">`: no `<`, `>`
 * or `&` (a label could otherwise close the tag), and no U+2028 / U+2029,
 * which older parsers read as line breaks. Still valid JSON.
 */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => {
    return `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`
  })
}
