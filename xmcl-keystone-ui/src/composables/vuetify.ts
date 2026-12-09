import { vuetify } from '@/vuetify'

export function useVuetifyColor() {
  const getColorCode = (code: string) => {
    const themeName = vuetify.theme.global.name.value
    const colors = vuetify.theme.themes.value[themeName]?.colors as Record<string, string> | undefined
    const direct = colors?.[code]
    if (direct) return direct
    return code
  }

  return {
    getColorCode,
  }
}

