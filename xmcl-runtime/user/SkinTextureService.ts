import { AUTHORITY_MICROSOFT, SkinTextureQuery, SkinTextureService as ISkinTextureService, SkinTextureServiceKey } from '@xmcl/runtime-api'
import { Inject, LauncherApp, LauncherAppKey } from '~/app'
import { AbstractService, ExposeServiceKey } from '~/service'
import { YggdrasilSeriveRegistry } from './YggdrasilSeriveRegistry'
import { SkinTextureFetcher } from './skinTextureFetcher'

const SKIN_TEXTURE_LOCK = 'skin-texture-service'
const CACHE_TTL_MS = 30 * 60 * 1000
const MOJANG_TEXTURE_HOSTS = ['textures.minecraft.net']

interface CacheEntry {
  dataUrl: string
  etag?: string
  expiresAt: number
}

@ExposeServiceKey(SkinTextureServiceKey)
export class SkinTextureService extends AbstractService implements ISkinTextureService {
  private readonly cache = new Map<string, CacheEntry>()

  private readonly fetcher: SkinTextureFetcher

  constructor(
    @Inject(LauncherAppKey) app: LauncherApp,
    private readonly yggdrasilRegistry?: YggdrasilSeriveRegistry,
  ) {
    super(app)
    this.fetcher = new SkinTextureFetcher((input, init) => this.app.fetch(input as any, init as any))
  }

  private allowedDomainsFor(authority: string): string[] {
    if (authority === AUTHORITY_MICROSOFT) return MOJANG_TEXTURE_HOSTS
    const service = this.yggdrasilRegistry?.getYggdrasilServices().find(candidate => candidate.url === authority)
    const domains = service?.authlibInjector?.skinDomains ?? []
    return domains.filter((domain: string) => typeof domain === 'string' && domain.length > 0)
  }

  private cacheKey(query: SkinTextureQuery): string {
    return `${query.authority}|${query.profileId}|${query.kind}`
  }

  async getTexture(query: SkinTextureQuery): Promise<string | undefined> {
    await this.initialize()
    if (!query?.url) return undefined
    return this.mutex.of(SKIN_TEXTURE_LOCK).runExclusive(async () => {
      const key = this.cacheKey(query)
      const cached = this.cache.get(key)
      if (cached && cached.expiresAt > Date.now()) return cached.dataUrl
      const domains = this.allowedDomainsFor(query.authority)
      if (domains.length === 0) return undefined
      const result = await this.fetcher.fetchDataUrl(query.url, domains, cached?.etag)
      if (result.status === 'not-modified' && cached) {
        this.cache.set(key, { ...cached, expiresAt: Date.now() + CACHE_TTL_MS })
        return cached.dataUrl
      }
      if (result.status !== 'ok') return undefined
      this.cache.set(key, { dataUrl: result.dataUrl, etag: result.etag, expiresAt: Date.now() + CACHE_TTL_MS })
      return result.dataUrl
    })
  }

  async refreshTexture(query: SkinTextureQuery): Promise<string | undefined> {
    await this.initialize()
    if (!query?.url) return undefined
    return this.mutex.of(SKIN_TEXTURE_LOCK).runExclusive(async () => {
      const key = this.cacheKey(query)
      const cached = this.cache.get(key)
      this.cache.delete(key)
      const domains = this.allowedDomainsFor(query.authority)
      if (domains.length === 0) return undefined
      const result = await this.fetcher.fetchDataUrl(query.url, domains, cached?.etag)
      if (result.status === 'not-modified' && cached) {
        this.cache.set(key, { ...cached, expiresAt: Date.now() + CACHE_TTL_MS })
        return cached.dataUrl
      }
      if (result.status !== 'ok') return undefined
      this.cache.set(key, { dataUrl: result.dataUrl, etag: result.etag, expiresAt: Date.now() + CACHE_TTL_MS })
      return result.dataUrl
    })
  }

  async refreshAccount(authority: string, profileId: string): Promise<void> {
    await this.initialize()
    return this.mutex.of(SKIN_TEXTURE_LOCK).runExclusive(async () => {
      for (const kind of ['skin', 'cape'] as const) {
        this.cache.delete(`${authority}|${profileId}|${kind}`)
      }
    })
  }
}