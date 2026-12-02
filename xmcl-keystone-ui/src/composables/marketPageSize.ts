import { createSharedComposable, useLocalStorage } from '@vueuse/core'

export const MARKET_PAGE_SIZE_OPTIONS = [20, 50, 100] as const

const MIN_PAGE_SIZE = MARKET_PAGE_SIZE_OPTIONS[0]
const MAX_PAGE_SIZE = MARKET_PAGE_SIZE_OPTIONS[MARKET_PAGE_SIZE_OPTIONS.length - 1]

export const useMarketPageSize = createSharedComposable(() => {
  const raw = useLocalStorage('marketPageSize', MIN_PAGE_SIZE)

  const pageSize = computed({
    get: () => {
      const v = raw.value
      if (typeof v !== 'number' || Number.isNaN(v)) return MIN_PAGE_SIZE
      return Math.min(Math.max(v, MIN_PAGE_SIZE), MAX_PAGE_SIZE)
    },
    set: (v: number) => {
      raw.value = Math.min(Math.max(v, MIN_PAGE_SIZE), MAX_PAGE_SIZE)
    },
  })

  return { pageSize }
})
