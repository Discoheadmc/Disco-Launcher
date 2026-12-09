import { InjectionKey } from 'vue'
import type { RendererActionScope } from '@/rendererAction'

export const kInstanceServerLaunch: InjectionKey<ReturnType<typeof useInstanceServerLaunch>> =
  Symbol('InstanceServerLaunch')

export function useInstanceServerLaunch() {
  const loading = ref(false)
  const canLaunch = ref(false)
  const running = ref(false)
  const active = ref(false)
  const port = ref(25565)
  const maxPlayers = ref(20)
  const target = ref<'local' | 'remote'>('local')

  let onLaunch: (() => Promise<void> | void) | undefined
  let onKill: (() => void) | undefined
  let onPrepare: ((action?: RendererActionScope) => Promise<string>) | undefined
  let onApplyConfiguration: ((action?: RendererActionScope) => Promise<void>) | undefined

  function setHandlers(handlers: { launch?: () => Promise<void> | void; kill?: () => void }) {
    onLaunch = handlers.launch
    onKill = handlers.kill
  }

  function setPreparationHandlers(handlers: {
    prepare?: (action?: RendererActionScope) => Promise<string>
    applyConfiguration?: (action?: RendererActionScope) => Promise<void>
  }) {
    onPrepare = handlers.prepare
    onApplyConfiguration = handlers.applyConfiguration
  }

  async function prepareServer(action?: RendererActionScope) {
    if (!onPrepare) throw new Error('Server configuration is not ready.')
    return onPrepare(action)
  }

  async function applyServerConfiguration(action?: RendererActionScope) {
    if (!onApplyConfiguration) throw new Error('Server configuration is not ready.')
    await onApplyConfiguration(action)
  }

  async function launchServer() {
    if (loading.value || !onLaunch) return
    try {
      loading.value = true
      await onLaunch()
    } finally {
      loading.value = false
    }
  }

  function killServer() {
    onKill?.()
  }

  return {
    loading,
    canLaunch,
    running,
    active,
    port,
    maxPlayers,
    target,
    setHandlers,
    setPreparationHandlers,
    prepareServer,
    applyServerConfiguration,
    launchServer,
    killServer,
  }
}
