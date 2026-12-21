/** Bytes → base64, in chunks: a spread of a few MB would overflow the call stack. */
export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

/**
 * Text → gzip → base64. A captured SVG repeats every element's full computed
 * style, so it shrinks to a few percent; the viewer inflates it with
 * `DecompressionStream` when the diagram is opened.
 */
export async function gzipBase64(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
  return toBase64(new Uint8Array(await new Response(stream).arrayBuffer()))
}
