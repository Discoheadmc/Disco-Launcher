import type { InstanceFile } from '@xmcl/instance'

export function remapModpackZipDownloads(file: InstanceFile, modpackFile: string): InstanceFile {
  if (!file.downloads) return file
  let changed = false
  const downloads = file.downloads.map((d) => {
    if (!d.startsWith('zip:///')) return d
    let url: URL
    try {
      url = new URL(d)
    } catch {
      return d
    }
    if (url.host) return d
    const entry = url.searchParams.get('entry')
    if (!entry) return d
    changed = true
    return `zip:///${modpackFile}?entry=${encodeURIComponent(entry)}`
  })
  return changed ? { ...file, downloads } : file
}
