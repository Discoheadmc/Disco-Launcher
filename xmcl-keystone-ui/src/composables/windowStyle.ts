import { injection } from '@/util/inject'
import { kEnvironment } from './environment'
import { kSettingsState } from './setting'

export function useWindowStyle() {
  const { state } = injection(kSettingsState)
  const env = injection(kEnvironment)
  const maximized = ref(false)
  const onMaximize = (v: boolean) => {
    maximized.value = v
  }
  const onMinimize = (v: boolean) => {
    maximized.value = v
  }
  windowController.on('maximize', onMaximize)
  windowController.on('minimize', onMinimize)
  onScopeDispose(() => {
    windowController.removeListener('maximize', onMaximize)
    windowController.removeListener('minimize', onMinimize)
  })
  const hideWindowControl = computed(() => env.value?.os === 'osx' || (env.value?.os === 'linux' && state.value?.linuxTitlebar))
  const shouldShiftBackControl = computed(() => env.value?.os === 'osx')
  return {
    shouldShiftBackControl,
    hideWindowControl,
  }
}
