import { describe, expect, test, vi } from 'vitest'
import { SkinTextureFetcher, isBlockedHost, isHostAllowed } from './skinTextureFetcher'

function png(width: number, height: number, filler = 0x80): Buffer {
  const buffer = Buffer.alloc(26)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0)
  buffer.writeUInt32BE(13, 8)
  buffer.write('IHDR', 12, 'latin1')
  buffer.writeUInt32BE(width, 16)
  buffer.writeUInt32BE(height, 20)
  return Buffer.concat([buffer, Buffer.alloc(64, filler)])
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
}

function pngResponse(status: number, body: Buffer, headers: Record<string, string> = {}): Response {
  return new Response(new Uint8Array(body), { status, headers: { 'content-type': 'image/png', ...headers } })
}

describe('SkinTextureFetcher', () => {
  test('accepts a 64x64 png from an allowed domain and returns a data url', async () => {
    const fetchImpl = vi.fn(async () => pngResponse(200, png(64, 64)))
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://textures.ely.by/skin.png', ['ely.by', '.ely.by'])
    expect(outcome.status).toBe('ok')
    if (outcome.status !== 'ok') return
    expect(outcome.dataUrl.startsWith('data:image/png;base64,')).toBe(true)
  })

  test('accepts a 64x32 png and a 128x128 hd png', async () => {
    for (const [w, h] of [[64, 32], [128, 128], [1024, 1024]]) {
      const fetchImpl = vi.fn(async () => pngResponse(200, png(w, h)))
      const fetcher = new SkinTextureFetcher(fetchImpl as any)
      const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
      expect(outcome.status).toBe('ok')
    }
  })

  test('rejects odd sizes such as 32x32 and 64x128', async () => {
    for (const [w, h] of [[32, 32], [64, 128], [2048, 2048], [0, 0]]) {
      const fetchImpl = vi.fn(async () => pngResponse(200, png(w, h)))
      const fetcher = new SkinTextureFetcher(fetchImpl as any)
      const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
      expect(outcome.status).toBe('invalid')
    }
  })

  test('rejects a png without the png signature', async () => {
    const bogus = Buffer.alloc(90, 0x41)
    bogus.writeUInt32BE(13, 8)
    bogus.write('IHDR', 12, 'latin1')
    bogus.writeUInt32BE(64, 16)
    bogus.writeUInt32BE(64, 20)
    const fetchImpl = vi.fn(async () => pngResponse(200, bogus))
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
    expect(outcome.status).toBe('invalid')
  })

  test('rejects a body larger than 2 MB', async () => {
    const buffer = png(64, 64)
    const huge = Buffer.concat([buffer, Buffer.alloc(2 * 1024 * 1024 + 1, 0)])
    const fetchImpl = vi.fn(async () => pngResponse(200, huge))
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
    expect(outcome.status).toBe('invalid')
  })

  test('rejects a domain that is not in the allowed list', async () => {
    const fetchImpl = vi.fn(async () => pngResponse(200, png(64, 64)))
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://evil.example/skin.png', ['ely.by'])
    expect(outcome.status).toBe('invalid')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  test('blocks loopback, private and link-local ip literals without fetching', async () => {
    for (const url of [
      'http://127.0.0.1/skin.png',
      'http://10.0.0.5/skin.png',
      'http://192.168.1.1/skin.png',
      'http://169.254.169.254/skin.png',
      'http://[::1]/skin.png',
      'http://localhost/skin.png',
      'http://router.local/skin.png',
    ]) {
      const fetchImpl = vi.fn(async () => pngResponse(200, png(64, 64)))
      const fetcher = new SkinTextureFetcher(fetchImpl as any)
      const outcome = await fetcher.fetchDataUrl(url, ['127.0.0.1', '10.0.0.5', 'localhost', 'router.local'])
      expect(outcome.status).toBe('invalid')
      expect(fetchImpl).not.toHaveBeenCalled()
    }
  })

  test('upgrades an http url to https before fetching', async () => {
    const calls: string[] = []
    const fetcher = new SkinTextureFetcher((async (input: any) => { calls.push(String(input)); return pngResponse(200, png(64, 64)) }) as any)
    const outcome = await fetcher.fetchDataUrl('http://ely.by/skin.png', ['ely.by'])
    expect(outcome.status).toBe('ok')
    expect(calls[0]).toBe('https://ely.by/skin.png')
  })

  test('follows at most three redirects and rejects the fourth', async () => {
    let calls = 0
    const fetchImpl = vi.fn(async () => {
      calls += 1
      return jsonResponse(302, {}, { location: 'https://ely.by/next' + calls + '.png' })
    })
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
    expect(outcome.status).toBe('invalid')
    expect(calls).toBeLessThanOrEqual(4)
  })

  test('rejects a redirect that leaves the allowed domains', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(302, {}, { location: 'https://evil.example/skin.png' }))
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
    expect(outcome.status).toBe('invalid')
  })

  test('reports not modified when the server answers 304', async () => {
    const blockedHost = await isBlockedHost('ely.by')
    expect(isHostAllowed('ely.by', ['ely.by'])).toBe(true)
    expect({ blockedHost }).toEqual({ blockedHost: false })
    const notModified = {
      status: 304,
      ok: false,
      headers: { get: () => null },
      arrayBuffer: async () => new ArrayBuffer(0),
    }
    const fetcher = new SkinTextureFetcher((async () => notModified) as any)
    const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'], '"etag"')
    expect(outcome.status).toBe('not-modified')
  })

  test('sends if-none-match when an etag is given', async () => {
    const inits: any[] = []
    const fetcher = new SkinTextureFetcher((async (_input: any, init: any) => { inits.push(init); return pngResponse(200, png(64, 64)) }) as any)
    await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'], '"abc"')
    expect(inits[0]?.headers['if-none-match']).toBe('"abc"')
  })

  test('rejects a 404 response', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(404, { error: 'Not Found' }))
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
    expect(outcome.status).toBe('invalid')
  })

  test('rejects a network failure', async () => {
    const fetchImpl = vi.fn(async () => { throw new Error('network down') })
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('https://ely.by/skin.png', ['ely.by'])
    expect(outcome.status).toBe('invalid')
  })

  test('rejects a non http protocol', async () => {
    const fetchImpl = vi.fn(async () => pngResponse(200, png(64, 64)))
    const fetcher = new SkinTextureFetcher(fetchImpl as any)
    const outcome = await fetcher.fetchDataUrl('file:///etc/passwd', ['ely.by'])
    expect(outcome.status).toBe('invalid')
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})