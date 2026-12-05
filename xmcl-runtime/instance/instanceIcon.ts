import { isAbsolute, join, relative } from 'path'

export const MEDIA_URL_PREFIX = 'http://launcher/media?path='

function hasScheme(icon: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(icon)
}

export function getMediaIconPath(icon: string): string | undefined {
  if (!icon.startsWith(MEDIA_URL_PREFIX)) return undefined
  const raw = icon.substring(MEDIA_URL_PREFIX.length)
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

export function toMediaIconUrl(iconPath: string): string {
  return MEDIA_URL_PREFIX + iconPath
}

export function resolveInstanceIcon(icon: string | undefined, instancePath: string): string {
  if (!icon) return ''
  if (hasScheme(icon)) return icon
  const abs = isAbsolute(icon) ? icon : join(instancePath, icon)
  return toMediaIconUrl(abs)
}

export function serializeInstanceIcon(icon: string | undefined, instancePath: string): string {
  if (!icon) return ''
  const mediaPath = getMediaIconPath(icon)
  if (!mediaPath) return icon
  const rel = relative(instancePath, mediaPath)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) {
    return icon
  }
  return rel.split('\\').join('/')
}
