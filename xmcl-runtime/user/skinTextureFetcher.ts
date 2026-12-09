import { lookup } from 'dns'
import { isIP } from 'net'

const MAX_TEXTURE_BYTES = 2 * 1024 * 1024
const MAX_REDIRECTS = 3
const FETCH_TIMEOUT_MS = 15_000
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const PRIVATE_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa']

export type TextureFetchOutcome =
  | { status: 'ok'; dataUrl: string; etag?: string }
  | { status: 'invalid' }
  | { status: 'not-modified' }

function isPrivateAddress(address: string): boolean {
  const ip = isIP(address) ? address : ''
  if (!ip) return false
  if (ip.includes(':')) {
    const lower = ip.toLowerCase()
    if (lower === '::1' || lower === '::') return true
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true
    if (lower.startsWith('fe80')) return true
    return false
  }
  const parts = ip.split('.').map(part => Number.parseInt(part, 10))
  if (parts.length !== 4 || parts.some(part => Number.isNaN(part))) return false
  const [a, b] = parts
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true
  if (a === 198 && (b === 18 || b === 19)) return true
  if (a === 198 && b === 51 && parts[2] === 100) return true
  if (a === 203 && b === 0 && parts[2] === 113) return true
  if (a >= 224) return true
  return false
}

async function hostResolvesToPrivate(host: string): Promise<boolean> {
  return new Promise((resolve) => {
    lookup(host, { all: false }, (error, address) => {
      if (error || !address) {
        resolve(false)
        return
      }
      resolve(isPrivateAddress(address))
    })
  })
}

export async function isBlockedHost(host: string): Promise<boolean> {
  const hostname = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (!hostname) return true
  if (hostname === 'localhost') return true
  if (PRIVATE_HOST_SUFFIXES.some(suffix => hostname.endsWith(suffix))) return true
  if (isIP(hostname)) return isPrivateAddress(hostname)
  return hostResolvesToPrivate(hostname)
}

export function isHostAllowed(host: string, allowedDomains: string[]): boolean {
  const hostname = host.toLowerCase().replace(/^\[|\]$/g, '')
  return allowedDomains.some((domain) => {
    const normalized = domain.toLowerCase().trim()
    if (!normalized) return false
    if (normalized.startsWith('.')) return hostname === normalized.substring(1) || hostname.endsWith(normalized)
    return hostname === normalized
  })
}

export function isValidTexturePng(buffer: Buffer): boolean {
  if (buffer.length < 24 + PNG_SIGNATURE.length) return false
  if (!buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return false
  if (buffer.toString('latin1', 12, 16) !== 'IHDR') return false
  const width = buffer.readUInt32BE(16)
  const height = buffer.readUInt32BE(20)
  if (width <= 0 || height <= 0) return false
  if (width === 64 && height === 64) return true
  if (width === 64 && height === 32) return true
  if (width === height && width % 64 === 0 && width <= 1024) return true
  return false
}

export class SkinTextureFetcher {
  constructor(private readonly fetchImpl: typeof fetch) { }

  async fetchDataUrl(url: string, allowedDomains: string[], etag?: string): Promise<TextureFetchOutcome> {
    let current: URL
    try {
      current = new URL(url)
    } catch {
      return { status: 'invalid' }
    }
    if (current.protocol === 'http:') {
      current.protocol = 'https:'
    }
    if (current.protocol !== 'https:' && current.protocol !== 'http:') {
      return { status: 'invalid' }
    }
    if (!isHostAllowed(current.hostname, allowedDomains)) return { status: 'invalid' }
    if (await isBlockedHost(current.hostname)) return { status: 'invalid' }

    let redirects = 0
    while (true) {
      const headers: Record<string, string> = {}
      if (etag) headers['if-none-match'] = etag
      let response: Response
      try {
        response = await this.fetchImpl(current.toString(), {
          redirect: 'manual',
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          headers,
        })
      } catch {
        return { status: 'invalid' }
      }
      if (response.status === 304) return { status: 'not-modified' }
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location || redirects >= MAX_REDIRECTS) return { status: 'invalid' }
        try {
          current = new URL(location, current)
        } catch {
          return { status: 'invalid' }
        }
        redirects += 1
        if (!isHostAllowed(current.hostname, allowedDomains)) return { status: 'invalid' }
        if (await isBlockedHost(current.hostname)) return { status: 'invalid' }
        continue
      }
      if (!response.ok) return { status: 'invalid' }
      const buffer = Buffer.from(await response.arrayBuffer())
      if (buffer.length > MAX_TEXTURE_BYTES) return { status: 'invalid' }
      if (!isValidTexturePng(buffer)) return { status: 'invalid' }
      const nextEtag = response.headers.get('etag') ?? undefined
      return { status: 'ok', dataUrl: `data:image/png;base64,${buffer.toString('base64')}`, etag: nextEtag }
    }
  }
}