import type { JavaRecord } from '@xmcl/runtime-api'

export function mergeJavaUpdate(current: JavaRecord[], update: JavaRecord | JavaRecord[]): JavaRecord[] {
  const incoming = Array.isArray(update) ? update : [update]
  const next = current.slice()
  let changed = false
  for (const j of incoming) {
    const idx = next.findIndex(jp => jp.path === j.path)
    if (idx >= 0) {
      const existed = next[idx]
      if (existed.majorVersion !== j.majorVersion
        || existed.version !== j.version
        || existed.valid !== j.valid
        || (j.arch && existed.arch !== j.arch)) {
        next[idx] = {
          ...existed,
          majorVersion: j.majorVersion,
          version: j.version,
          valid: j.valid,
          arch: j.arch || existed.arch,
        }
        changed = true
      }
    } else {
      next.push(j)
      changed = true
    }
  }
  return changed ? next : current
}
