import { useService } from '@/composables'
import { injection } from '@/util/inject'
import { BaseServiceKey, Environment, Settings } from '@xmcl/runtime-api'
import { InjectionKey, Ref } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { kEnvironment } from './environment'
import { useState } from './syncableState'

export const kUpdateSettings: InjectionKey<ReturnType<typeof useUpdateSettings>> = Symbol('UpdateSettings')

export function useUpdateSettings() {
  const { checkUpdate, downloadUpdate, quitAndInstall } = useService(BaseServiceKey)
  const env: Ref<Environment | undefined> = injection(kEnvironment)
  const { state } = injection(kSettingsState)
  const updateStatus = computed(() => state.value?.updateStatus)
  const updateInfo = computed(() => state.value?.updateInfo)
  const version = computed(() => env.value?.version ?? '0.0.0')
  const installing = ref(false)
  async function install() {
    installing.value = true
    try {
      await quitAndInstall()
    } finally {
      installing.value = false
    }
  }

  const downloadingUpdate = ref(false)
  async function download() {
    downloadingUpdate.value = true
    try {
      await downloadUpdate()
    } finally {
      downloadingUpdate.value = false
    }
  }

  const checkingUpdate = ref(false)
  async function check() {
    checkingUpdate.value = true
    try {
      await checkUpdate()
    } finally {
      checkingUpdate.value = false
    }
  }

  return {
    version,
    quitAndInstall: install,
    downloadUpdate: download,
    checkUpdate: check,
    installing,
    updateStatus,
    checkingUpdate,
    downloadingUpdate,
    updateInfo,
  }
}
export const kSettingsState: InjectionKey<ReturnType<typeof useSettingsState>> = Symbol('Settings')

export function useSettingsState() {
  const { getSettings } = useService(BaseServiceKey)
  return useState(getSettings, Settings)
}

export function useGlobalSettings({ state } = injection(kSettingsState)) {
  const globalAssignMemory = computed(() => state.value?.globalAssignMemory ?? false)
  const globalMinMemory = computed(() => state.value?.globalMinMemory ?? 0)
  const globalMaxMemory = computed(() => state.value?.globalMaxMemory ?? 0)
  const globalJava = computed(() => state.value?.globalJava ?? '')
  const globalVmOptions = computed(() => state.value?.globalVmOptions ?? [])
  const globalMcOptions = computed(() => state.value?.globalMcOptions ?? [])
  const globalFastLaunch = computed(() => state.value?.globalFastLaunch ?? false)
  const globalHideLauncher = computed(() => state.value?.globalHideLauncher ?? false)
  const globalFreeMemoryWhileGameRunning = computed(() => state.value?.globalFreeMemoryWhileGameRunning ?? true)
  const globalDisableHardwareAcceleration = computed(() => state.value?.globalDisableHardwareAcceleration ?? false)
  const globalShowLog = computed(() => state.value?.globalShowLog ?? false)
  const globalDisableAuthlibInjector = computed(() => state.value?.globalDisableAuthlibInjector ?? true)
  const globalDisableElyByAuthlib = computed(() => state.value?.globalDisableElyByAuthlib ?? false)
  const globalPrependCommand = computed(() => state.value?.globalPrependCommand ?? '')
  const globalPreExecuteCommand = computed(() => state.value?.globalPreExecuteCommand ?? '')
  const globalEnv = computed(() => state.value?.globalEnv ?? {})
  const globalResolution = computed(() => state.value?.globalResolution)
  const setGlobalSettings = (setting: {
    globalMinMemory: number
    globalMaxMemory: number
    globalAssignMemory: boolean | 'auto'
    globalJava: string
    globalVmOptions: string[]
    globalMcOptions: string[]
    globalFastLaunch: boolean
    globalHideLauncher: boolean
    globalFreeMemoryWhileGameRunning: boolean
    globalDisableHardwareAcceleration: boolean
    globalShowLog: boolean
    globalDisableAuthlibInjector: boolean
    globalDisableElyByAuthlib: boolean
    globalPrependCommand: string
    globalPreExecuteCommand: string
    globalEnv: Record<string, string>
    globalResolution: { width?: number; height?: number; fullscreen?: boolean; monitor?: string }
  }) => {
    state.value?.globalInstanceSetting(setting)
  }

  return {
    globalAssignMemory,
    globalMinMemory,
    globalMaxMemory,
    globalJava,
    globalVmOptions,
    globalMcOptions,
    globalFastLaunch,
    globalHideLauncher,
    globalFreeMemoryWhileGameRunning,
    globalDisableHardwareAcceleration,
    globalShowLog,
    globalDisableAuthlibInjector,
    globalDisableElyByAuthlib,
    globalPrependCommand,
    globalPreExecuteCommand,
    globalEnv,
    globalResolution,
    setGlobalSettings,
  }
}
export function useGameDirectory() {
  const { getGameDataDirectory, migrate, openDirectory } = useService(BaseServiceKey)
  const root = ref('')
  onMounted(() => {
    getGameDataDirectory().then((r) => {
      root.value = r
    })
  })
  const setGameDirectory = async (value: string) => {
    root.value = value
    await migrate({ destination: value })
  }

  function showGameDirectory() {
    if (root.value) {
      openDirectory(root.value)
    }
  }
  return {
    root,
    setGameDirectory,
    showGameDirectory,
  }
}

export function parseProxy(proxy: string) {
  try {
    const url = new URL(proxy)
    return {
      host: url.hostname,
      port: url.port,
    }
  } catch (e) {
    return {
      host: '',
      port: '',
    }
  }
}

export function formatProxy(host: string, port: string) {
  const value = host.trim()
  const configuredPort = port.trim()
  if (!value && !configuredPort) return ''

  let protocol = 'http:'
  let hostname = value
  let embeddedPort = ''
  try {
    const url = new URL(value.includes('://') ? value : `http://${value}`)
    protocol = url.protocol
    hostname = url.hostname
    embeddedPort = url.port
  } catch (e) {}

  const effectivePort = configuredPort || embeddedPort
  return `${protocol}//${hostname}${effectivePort ? `:${effectivePort}` : ''}`
}

export function useSettings() {
  const streamerMode = inject('streamerMode', useLocalStorage('streamerMode', false, { writeDefaults: false }))
  const { state, error, isValidating } = injection(kSettingsState)

  const getProxy = () => {
    return parseProxy(state.value?.httpProxy || '')
  }

  const locales = computed(() => state.value?.locales || [])
  const selectedLocale = computed({
    get: () => locales.value.find(l => l.locale === state.value?.locale)?.locale || 'en',
    set: v => state.value?.localeSet(v),
  })
  const enableDedicatedGPUOptimization = computed({
    get: () => state.value?.enableDedicatedGPUOptimization ?? false,
    set: v => state.value?.enableDedicatedGPUOptimizationSet(v),
  })
  const apiSetsPreference = computed({
    get: () => state.value?.apiSetsPreference ?? '',
    set: v => state.value?.apiSetsPreferenceSet(v),
  })
  const replaceNative = computed({
    get: () => state.value?.replaceNatives ?? 'legacy-only' as string | false,
    set: v => state.value?.replaceNativesSet(v as any),
  })
  const maxSockets = ref(state.value?.maxSockets)
  const maxAPISockets = ref(state.value?.maxAPISockets)
  const proxy = ref(getProxy())
  const httpProxyEnabled = computed({
    get: () => state.value?.httpProxyEnabled ?? false,
    set: v => state.value?.httpProxyEnabledSet(v),
  })
  const developerMode = computed({
    get: () => state.value?.developerMode ?? false,
    set: v => state.value?.developerModeSet(v),
  })
  const disableTelemetry = computed({
    get: () => state.value?.disableTelemetry ?? false,
    set: v => state.value?.disableTelemetrySet(v),
  })
  const enableDiscord = computed({
    get: () => state.value?.discordPresence ?? false,
    set: (v) => state.value?.discordPresenceSet(v),
  })
  const apiSets = computed(() => state.value?.apiSets || [])
  const showMinecraftSnapshots = computed({
    get: () => state.value?.showMinecraftSnapshots ?? false,
    set: v => state.value?.showMinecraftSnapshotsSet(v),
  })
  const autoDownload = computed({
    get: () => state.value?.autoDownload ?? false,
    set: v => state.value?.autoDownloadSet(v),
  })
  const autoInstallOnAppQuit = computed({
    get: () => state.value?.autoInstallOnAppQuit ?? true,
    set: v => state.value?.autoInstallOnAppQuitSet(v),
  })
  const backgroundHomePage = computed({
    get: () => state.value?.backgroundHomePage ?? false,
    set: v => state.value?.backgroundHomePageSet(v),
  })
  const backgroundInstancePages = computed({
    get: () => state.value?.backgroundInstancePages ?? false,
    set: v => state.value?.backgroundInstancePagesSet(v),
  })
  const backgroundStorePage = computed({
    get: () => state.value?.backgroundStorePage ?? false,
    set: v => state.value?.backgroundStorePageSet(v),
  })
  const backgroundSettingsPage = computed({
    get: () => state.value?.backgroundSettingsPage ?? false,
    set: v => state.value?.backgroundSettingsPageSet(v),
  })
  const backgroundAccountPage = computed({
    get: () => state.value?.backgroundAccountPage ?? false,
    set: v => state.value?.backgroundAccountPageSet(v),
  })
  const backgroundDimmer = computed({
    get: () => state.value?.backgroundDimmer ?? 50,
    set: v => state.value?.backgroundDimmerSet(v),
  })

  onMounted(() => {
    const p = getProxy()
    proxy.value.host = p.host
    proxy.value.port = p.port
  })

  watch(computed(() => state.value?.httpProxy), () => {
    const p = getProxy()
    proxy.value.host = p.host
    proxy.value.port = p.port
  })

  onUnmounted(() => {
    const p = proxy.value
    const newValue = formatProxy(p.host, p.port)
    if (newValue !== state.value?.httpProxy) {
      state.value?.httpProxySet(newValue)
    }
    if (state.value?.maxSockets !== maxSockets.value) {
      state.value?.maxSocketsSet(Number(maxSockets.value))
    }
    if (state.value?.maxAPISockets !== maxAPISockets.value) {
      state.value?.maxAPISocketsSet(Number(maxAPISockets.value))
    }
  })

  const quickActionShortcut = computed({
    get: () => state.value?.quickActionShortcut ?? '',
    set: (v) => state.value?.quickActionShortcutSet(v),
  })

  // Disco: UI identity toggles. Applied immediately - the shell reads a
  // computed, so flipping either one re-renders the layout with no restart.
  // Defaults match the runtime schema (both true); an absent key in an old
  // setting.json still resolves to true here.
  const inventoryTheme = computed({
    get: () => state.value?.inventoryTheme ?? true,
    set: (v) => state.value?.inventoryThemeSet(v),
  })
  const dashboardHome = computed({
    get: () => state.value?.dashboardHome ?? true,
    set: (v) => state.value?.dashboardHomeSet(v),
  })

  // Disco Launcher: Beta Mode gate. The two layout features below only run
  // while Beta Mode is on; every consumer reads the effective value, never
  // the raw key. Existing installs are migrated once when setting.json is
  // loaded (xmcl-runtime/settings/pluginSettings.ts).
  const betaMode = computed({
    get: () => state.value?.betaMode ?? false,
    set: (v) => state.value?.betaModeSet(v),
  })
  const inventoryThemeEffective = computed(() => betaMode.value && inventoryTheme.value)
  const dashboardHomeEffective = computed(() => betaMode.value && dashboardHome.value)

  return {
    enableDedicatedGPUOptimization,
    streamerMode,
    developerMode,
    betaMode,
    inventoryThemeEffective,
    dashboardHomeEffective,
    httpProxyEnabled,
    enableDiscord,
    quickActionShortcut,
    inventoryTheme,
    dashboardHome,
    showMinecraftSnapshots,
    autoDownload,
    autoInstallOnAppQuit,
    backgroundHomePage,
    backgroundInstancePages,
    backgroundStorePage,
    backgroundSettingsPage,
    backgroundAccountPage,
    backgroundDimmer,
    maxSockets,
    maxAPISockets,
    locales,
    proxy,
    replaceNative,
    selectedLocale,
    apiSetsPreference,
    apiSets,
    disableTelemetry,
    error,
    isValidating,
  }
}
