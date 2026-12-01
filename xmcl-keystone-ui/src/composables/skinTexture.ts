import { SkinTextureServiceKey } from '@xmcl/runtime-api'
import { ref, Ref, watch } from 'vue'
import { useService } from '@/composables'

export interface SkinTextureQuery {
  authority: string
  profileId: string
  kind: 'skin' | 'cape'
  url: string
}

const cache = new Map<string, string>()

function keyOf(query: SkinTextureQuery): string {
  return `${query.authority}|${query.profileId}|${query.kind}`
}

function isDirectUrl(source: string): boolean {
  if (source.startsWith('data:') || source.startsWith('file:') || source.startsWith('blob:')) return true
  try {
    return new URL(source).host === 'launcher'
  } catch {
    return true
  }
}

export function invalidateSkinTextureCache(authority: string, profileId: string) {
  for (const kind of ['skin', 'cape'] as const) {
    cache.delete(`${authority}|${profileId}|${kind}`)
  }
}

export function useSkinTextureUrl(
  url: Ref<string | undefined>,
  authority: Ref<string | undefined>,
  profileId: Ref<string | undefined>,
  kind: 'skin' | 'cape' = 'skin',
) {
  const { getTexture, refreshTexture } = useService(SkinTextureServiceKey)
  const resolved = ref('')
  const generation = ref(0)
  let currentKey = ''

  async function resolve(force: boolean) {
    const source = url.value
    if (!source) {
      resolved.value = ''
      currentKey = ''
      return
    }
    if (isDirectUrl(source)) {
      resolved.value = source
      currentKey = ''
      return
    }
    const query: SkinTextureQuery | undefined = authority.value && profileId.value
      ? { authority: authority.value, profileId: profileId.value, kind, url: source }
      : undefined
    if (!query) {
      resolved.value = source
      currentKey = ''
      return
    }
    const key = keyOf(query)
    const cached = cache.get(key)
    if (cached && !force) {
      currentKey = key
      resolved.value = cached
      return
    }
    currentKey = key
    const data = await (force ? refreshTexture(query) : getTexture(query)).catch(() => undefined)
    if (data) cache.set(key, data)
    if (currentKey === key) {
      resolved.value = data ?? source
    }
  }

  watch([url, authority, profileId, generation], () => { resolve(false) }, { immediate: true })

  return {
    dataUrl: resolved,
    refresh: () => {
      const source = url.value
      const query: SkinTextureQuery | undefined = authority.value && profileId.value && source
        ? { authority: authority.value, profileId: profileId.value, kind, url: source }
        : undefined
      if (!query) return
      cache.delete(keyOf(query))
      resolve(true)
    },
  }
}

export function useSkinTextureRefresh() {
  const { refreshAccount } = useService(SkinTextureServiceKey)
  return (authority: string, profileId: string) => {
    invalidateSkinTextureCache(authority, profileId)
    return refreshAccount(authority, profileId).catch(() => undefined)
  }
}