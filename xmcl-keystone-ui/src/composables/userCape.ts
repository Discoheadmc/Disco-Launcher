import { computed, Ref, shallowRef } from 'vue'
import { LocalCapeServiceKey } from '@xmcl/runtime-api'
import { useService } from '@/composables'

const capes = shallowRef<Record<string, string>>({})
let refreshPromise: Promise<void> | undefined

export function useUserCape() {
  const service = useService(LocalCapeServiceKey)

  async function refresh() {
    if (refreshPromise) return refreshPromise
    refreshPromise = (async () => {
      try {
        const state = await service.getState()
        capes.value = state.capes
      } catch {
        // Keep the previous snapshot on transient backend failures.
      } finally {
        refreshPromise = undefined
      }
    })()
    return refreshPromise
  }

  void refresh()

  function capeFor(accountKey: Ref<string>) {
    return computed(() => capes.value[accountKey.value] || '')
  }

  async function setCape(accountKey: Ref<string>, source: string) {
    const url = await service.setCape({ account: accountKey.value, source })
    capes.value = { ...capes.value, [accountKey.value]: url }
    return url
  }

  async function removeCape(accountKey: Ref<string>) {
    await service.removeCape(accountKey.value)
    const next = { ...capes.value }
    delete next[accountKey.value]
    capes.value = next
  }

  return { capes, refresh, capeFor, setCape, removeCape }
}

export function useAccountCustomCape(accountKey: Ref<string>) {
  const { capes, refresh, capeFor, setCape, removeCape } = useUserCape()
  const capeUrl = capeFor(accountKey)
  return {
    capeUrl,
    refresh,
    setCape: (source: string) => setCape(accountKey, source),
    removeCape: () => removeCape(accountKey),
  }
}
