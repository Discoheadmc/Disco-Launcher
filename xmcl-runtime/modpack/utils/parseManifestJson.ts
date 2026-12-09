export function parseManifestJson<T = unknown>(buf: Buffer | string): T {
  let text = typeof buf === 'string' ? buf : buf.toString('utf-8')
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1)
  }
  return JSON.parse(text) as T
}
