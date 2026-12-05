import { ThemeServiceKey } from '@xmcl/runtime-api'
import { useStyleTag } from '@vueuse/core'
import { InjectionKey, Ref, computed, onScopeDispose, ref } from 'vue'
import { useService } from './service'
import type { UIThemeDataV1 } from './theme'

export const kCustomCss: InjectionKey<ReturnType<typeof useCustomCss>> = Symbol('CustomCss')

export interface CustomCssDeps {
  currentTheme: Ref<UIThemeDataV1>
  instanceTheme: Ref<UIThemeDataV1 | undefined>
  instanceCss: Ref<string>
  suppressed: Ref<boolean>
}

export function useCustomCss(deps: CustomCssDeps) {
  const service = useService(ThemeServiceKey)
  const { getCustomCss, setCustomCss } = service

  const css = ref('')
  const loading = ref(true)

  async function refresh() {
    try {
      css.value = await getCustomCss()
    } catch (e) {
      console.error('Failed to load custom CSS', e)
    } finally {
      loading.value = false
    }
  }

  refresh()

  const onCustomCssChanged = (content: string) => {
    css.value = content
  }
  service.on('custom-css-changed', onCustomCssChanged)
  onScopeDispose(() => {
    service.removeListener('custom-css-changed', onCustomCssChanged)
  })

  const instanceActive = computed(() => !!deps.instanceTheme.value && !deps.suppressed.value)

  const effectiveEnabled = computed(() => (instanceActive.value
    ? !!deps.instanceTheme.value?.customCssEnabled
    : !!deps.currentTheme.value.customCssEnabled))

  const effectiveCss = computed(() => {
    if (!effectiveEnabled.value) return ''
    return instanceActive.value ? deps.instanceCss.value : css.value
  })

  useStyleTag(effectiveCss, {
    immediate: true,
    id: 'xmcl-custom-css',
  })

  const customBackgroundVideo = computed(() => {
    if (!effectiveEnabled.value) return ''
    const source = instanceActive.value ? deps.instanceCss.value : css.value
    const match = source.match(/--custom-background-video\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/)
    return match ? match[1].trim() : ''
  })

  async function save(content: string) {
    css.value = content
    await setCustomCss(content)
  }

  return {
    css,
    loading,
    refresh,
    save,
    customBackgroundVideo,
  }
}
