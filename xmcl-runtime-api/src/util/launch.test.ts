import { describe, test, expect } from 'vitest'
import { generateLaunchOptionsWithGlobal, getAuthlibInjectorServer } from './launch'
import type { Instance } from '@xmcl/instance'
import type { UserProfile } from '../entities/user.schema'
import type { GenerateLaunchOptions } from './launch'

const ELYBY_AUTHORITY = 'https://authserver.ely.by/api/authlib-injector'
const CUSTOM_AUTHORITY = 'http://127.0.0.1:8791/api/authlib-injector'
const OFFLINE_AUTHORITY = 'x://dev'

function makeInstance(): Instance {
  return { path: '/home/u/inst/foo', name: 'foo' } as unknown as Instance
}

function makeUser(authority: string): UserProfile {
  return {
    id: 'u1',
    username: 'tester',
    authority,
    profiles: {},
  } as unknown as UserProfile
}

function makeOptions(overrides: Partial<GenerateLaunchOptions> = {}): GenerateLaunchOptions {
  return {
    token: 'token',
    operationId: 'op',
    javaPath: '/jdk-21/bin/java',
    globalEnv: {},
    globalVmOptions: [],
    globalMcOptions: [],
    globalPrependCommand: '',
    globalAssignMemory: false,
    globalMinMemory: 0,
    globalMaxMemory: 0,
    globalDisableAuthlibInjector: false,
    globalDisableElyByAuthlib: false,
    modCount: 0,
    getOrInstallAuthlibInjector: async () => '/libraries/authlib-injector.jar',
    track: (async (_t: string, operation: () => Promise<unknown>) => operation()) as GenerateLaunchOptions['track'],
    ...overrides,
  }
}

describe('getAuthlibInjectorServer', () => {
  test('maps the Ely.by authority to the bare alias documented by Ely.by', () => {
    // Ely.by answers https://ely.by with an ALI header pointing at
    // https://account.ely.by/api/authlib-injector, so the javaagent argument
    // must be the alias, not the full authority URL.
    expect(getAuthlibInjectorServer(ELYBY_AUTHORITY)).toBe('ely.by')
  })

  test('is case-insensitive about the host', () => {
    expect(getAuthlibInjectorServer('https://AuthServer.Ely.By/api/authlib-injector')).toBe('ely.by')
  })

  test('keeps a third-party authlib-injector server url unchanged', () => {
    expect(getAuthlibInjectorServer(CUSTOM_AUTHORITY)).toBe(CUSTOM_AUTHORITY)
    expect(getAuthlibInjectorServer('https://littleskin.cn/api/yggdrasil')).toBe('https://littleskin.cn/api/yggdrasil')
  })

  test('passes non-url authorities through untouched', () => {
    expect(getAuthlibInjectorServer(OFFLINE_AUTHORITY)).toBe(OFFLINE_AUTHORITY)
    expect(getAuthlibInjectorServer('not a url')).toBe('not a url')
  })
})

describe('generateLaunchOptionsWithGlobal yggdrasil agent', () => {
  test('uses the ely.by alias for the Ely.by authority', async () => {
    const options = await generateLaunchOptionsWithGlobal(
      makeInstance(),
      makeUser(ELYBY_AUTHORITY),
      '1.21.1',
      makeOptions(),
    )

    expect(options.yggdrasilAgent).toEqual({
      jar: '/libraries/authlib-injector.jar',
      server: 'ely.by',
    })
  })

  test('uses the full url for a third-party auth server', async () => {
    const options = await generateLaunchOptionsWithGlobal(
      makeInstance(),
      makeUser(CUSTOM_AUTHORITY),
      '1.21.1',
      makeOptions(),
    )

    expect(options.yggdrasilAgent?.server).toBe(CUSTOM_AUTHORITY)
  })

  test('omits the agent when authlib-injector is globally disabled', async () => {
    const options = await generateLaunchOptionsWithGlobal(
      makeInstance(),
      makeUser(ELYBY_AUTHORITY),
      '1.21.1',
      makeOptions({ globalDisableAuthlibInjector: true }),
    )

    expect(options.yggdrasilAgent).toBeUndefined()
  })

  test('omits the agent in dry mode', async () => {
    const options = await generateLaunchOptionsWithGlobal(
      makeInstance(),
      makeUser(ELYBY_AUTHORITY),
      '1.21.1',
      makeOptions({ dry: true }),
    )

    expect(options.yggdrasilAgent).toBeUndefined()
  })
})