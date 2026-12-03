import { describe, expect, test } from 'vitest'
import { resolveElybyTarget, startElybyAuthlibProxy } from './elybyProxy'

const UUID = 'b6beadbb1f91432088b0a24255a779d9'

describe('resolveElybyTarget', () => {
  test('rewrites the profile endpoint to the path Ely.by documents', () => {
    expect(resolveElybyTarget(`/sessionserver/session/minecraft/profile/${UUID}`))
      .toBe(`https://authserver.ely.by/session/profile/${UUID}`)
  })

  test('keeps query parameters like unsigned=false', () => {
    expect(resolveElybyTarget(`/sessionserver/session/minecraft/profile/${UUID}?unsigned=false`))
      .toBe(`https://authserver.ely.by/session/profile/${UUID}?unsigned=false`)
  })

  test('forwards the injector metadata endpoint to Ely.by unchanged', () => {
    expect(resolveElybyTarget('/api/authlib-injector'))
      .toBe('https://authserver.ely.by/api/authlib-injector')
  })

  test('maps mojang namespace endpoints to the authserver host', () => {
    expect(resolveElybyTarget('/api/profiles/minecraft'))
      .toBe('https://authserver.ely.by/api/profiles/minecraft')
    expect(resolveElybyTarget('/session/hasJoined?username=a&serverId=b'))
      .toBe('https://authserver.ely.by/session/hasJoined?username=a&serverId=b')
    expect(resolveElybyTarget('/session/legacy/hasJoined?user=a'))
      .toBe('https://authserver.ely.by/session/legacy/hasJoined?user=a')
  })

  test('unwraps the /https/ prefix injected by the injector filters', () => {
    expect(resolveElybyTarget('/https/api.minecraftservices.com/publickeys'))
      .toBe('https://api.minecraftservices.com/publickeys')
    expect(resolveElybyTarget('/https/api.minecraftservices.com/player/attributes'))
      .toBe('https://api.minecraftservices.com/player/attributes')
  })

  test('falls back to the authserver host for any other path', () => {
    expect(resolveElybyTarget('/auth/authenticate'))
      .toBe('https://authserver.ely.by/auth/authenticate')
  })

  test('strips the apiRoot prefix the injector adds to session endpoints', () => {
    expect(resolveElybyTarget(`/api/authlib-injector/sessionserver/session/minecraft/profile/${UUID}`))
      .toBe(`https://authserver.ely.by/session/profile/${UUID}`)
    expect(resolveElybyTarget('/api/authlib-injector/sessionserver/session/minecraft/join'))
      .toBe('https://authserver.ely.by/session/join')
    expect(resolveElybyTarget('/api/authlib-injector/api/profiles/minecraft'))
      .toBe('https://authserver.ely.by/api/profiles/minecraft')
  })

  test('the metadata endpoint path itself is forwarded unchanged', () => {
    expect(resolveElybyTarget('/api/authlib-injector'))
      .toBe('https://authserver.ely.by/api/authlib-injector')
  })
})

describe('startElybyAuthlibProxy', () => {
  test('listens on a localhost port and rewrites the upstream host', async () => {
    const proxy = await startElybyAuthlibProxy()
    expect(proxy.port).toBeGreaterThan(0)
    try {
      const response = await fetch(`http://127.0.0.1:${proxy.port}/api/authlib-injector`)
      expect(response.status).toBe(200)
      const metadata = await response.json()
      expect(metadata.skinDomains).toContain('ely.by')
    } finally {
      proxy.close()
    }
  })
})