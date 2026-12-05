import { StorageSerializers, useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'

export interface McSettingsFavorite {
  sourcePath: string
  sourceName: string
  settings: Record<string, any>
  updatedAt: number
}

export const MC_FAVORITE_EXCLUDED_KEYS: readonly string[] = [
  'version',
  'resourcePacks',
  'incompatibleResourcePacks',
  'lastServer',
  'tutorialStep',
  'onboarding',
  'shaderPack',
  'shaderPackWarn',
]

const STORAGE_KEY = 'mc-settings-favorite'

const favorite = useLocalStorage<McSettingsFavorite | undefined>(STORAGE_KEY, undefined, {
  deep: true,
  writeDefaults: false,
  serializer: StorageSerializers.object,
})

export function isExcludedFromFavorite(key: string) {
  return MC_FAVORITE_EXCLUDED_KEYS.includes(key) || key.startsWith('key_') || key.startsWith('modelPart_')
}

export function toFavoriteSettings(settings: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [key, value] of Object.entries(settings)) {
    if (isExcludedFromFavorite(key)) continue
    result[key] = value
  }
  return result
}

export function useMcSettingsFavorite() {
  const hasFavorite = computed(
    () => !!favorite.value && Object.keys(favorite.value.settings ?? {}).length > 0,
  )

  function isFavoriteOf(path: string) {
    return !!path && hasFavorite.value && favorite.value?.sourcePath === path
  }

  function saveFavorite(payload: Omit<McSettingsFavorite, 'updatedAt'>) {
    favorite.value = { ...payload, updatedAt: Date.now() }
  }

  function removeFavorite() {
    favorite.value = undefined
  }

  return {
    favorite,
    hasFavorite,
    isFavoriteOf,
    saveFavorite,
    removeFavorite,
  }
}
