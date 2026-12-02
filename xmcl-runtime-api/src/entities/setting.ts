import { type InvalidDirectoryErrorCode } from '../services/BaseService'
import { type SettingSchema } from './setting.schema'
import { type ReleaseInfo } from './update'

export class Settings implements SettingSchema {
  globalDisableAuthlibInjector = false
  globalDisableElyByAuthlib = false
  globalMinMemory = 0
  globalMaxMemory = 0
  globalAssignMemory: 'auto' | boolean = false
  globalJava: string = ''
  globalVmOptions: string[] = []
  globalMcOptions: string[] = []
  globalPrependCommand: string = ''
  globalPreExecuteCommand: string = ''
  globalFastLaunch = false
  globalHideLauncher = false
  globalFreeMemoryWhileGameRunning = true
  globalDisableHardwareAcceleration = false
  globalShowLog = false
  globalEnv: Record<string, string> = {}
  globalResolution: { width?: number; height?: number; fullscreen?: boolean; monitor?: string } = {}
  discordPresence = false
  developerMode = false
  betaMode: boolean | undefined = false
  disableTelemetry = true
  linuxTitlebar = false
  windowTranslucent = false
  quickActionShortcut = ''

  inventoryTheme = true
  dashboardHome = true
  showMinecraftSnapshots = false

  backgroundHomePage = false
  backgroundInstancePages = false
  backgroundStorePage = false
  backgroundSettingsPage = false
  backgroundAccountPage = false
  backgroundDimmer = 50

  locale = ''

  theme = 'dark' as 'dark' | 'light' | 'system'
  locales: {
    locale: string
    name: string
  }[] = []

  updateInfo: ReleaseInfo | null = null
  updateStatus: 'ready' | 'none' | 'pending' = 'none'
  allowPrerelease = false
  autoInstallOnAppQuit = true
  autoDownload = false
  enableDedicatedGPUOptimization = true
  apiSetsPreference: 'mojang' | 'bmcl' | '' = ''
  apiSets = [{ name: 'bmcl', url: 'https://bmclapi2.bangbang93.com' }]
  online = false
  replaceNatives: 'all' | 'legacy-only' | false = 'legacy-only'

  httpProxy = ''

  httpProxyEnabled = false

  curseforgeApiKey = ''

  maxSockets = 0

  maxAPISockets = 0

  diskFullError = false

  databaseReady = false

  corruptedResourceCount = 0

  invalidGameDataPath: InvalidDirectoryErrorCode = undefined

  config(config: SettingSchema) {
    this.locale = config.locale
    this.autoDownload = config.autoDownload || false
    this.autoInstallOnAppQuit = config.autoInstallOnAppQuit ?? true
    this.allowPrerelease = config.allowPrerelease || false
    this.apiSetsPreference = config.apiSetsPreference
    this.httpProxy = config.httpProxy
    this.httpProxyEnabled = config.httpProxyEnabled
    this.curseforgeApiKey = config.curseforgeApiKey ?? ''
    this.maxSockets = config.maxSockets ?? 16
    this.maxAPISockets = config.maxAPISockets ?? 0
    this.theme = config.theme
    this.globalMinMemory = config.globalMinMemory
    this.globalMaxMemory = config.globalMaxMemory
    this.globalAssignMemory = config.globalAssignMemory
    this.globalJava = config.globalJava
    this.globalVmOptions = config.globalVmOptions
    this.globalMcOptions = config.globalMcOptions
    this.globalFastLaunch = config.globalFastLaunch
    this.globalPrependCommand = config.globalPrependCommand
    this.globalHideLauncher = config.globalHideLauncher
    this.globalFreeMemoryWhileGameRunning = config.globalFreeMemoryWhileGameRunning ?? true
    this.globalDisableHardwareAcceleration = config.globalDisableHardwareAcceleration ?? false
    this.globalShowLog = config.globalShowLog
    this.globalDisableElyByAuthlib = config.globalDisableElyByAuthlib
    this.globalDisableAuthlibInjector = config.globalDisableAuthlibInjector
    this.globalPreExecuteCommand = config.globalPreExecuteCommand
    this.globalEnv = config.globalEnv
    this.discordPresence = config.discordPresence
    this.developerMode = config.developerMode
    this.betaMode = config.betaMode
    this.disableTelemetry = config.disableTelemetry
    this.linuxTitlebar = config.linuxTitlebar
    this.windowTranslucent = config.windowTranslucent
    this.enableDedicatedGPUOptimization = config.enableDedicatedGPUOptimization
    this.replaceNatives = config.replaceNatives
    this.globalResolution = config.globalResolution
    this.quickActionShortcut = config.quickActionShortcut ?? ''
    this.inventoryTheme = config.inventoryTheme ?? true
    this.dashboardHome = config.dashboardHome ?? true
    this.showMinecraftSnapshots = config.showMinecraftSnapshots ?? false
    this.backgroundHomePage = config.backgroundHomePage ?? false
    this.backgroundInstancePages = config.backgroundInstancePages ?? false
    this.backgroundStorePage = config.backgroundStorePage ?? false
    this.backgroundSettingsPage = config.backgroundSettingsPage ?? false
    this.backgroundAccountPage = config.backgroundAccountPage ?? false
    this.backgroundDimmer = config.backgroundDimmer ?? 50
  }

  showMinecraftSnapshotsSet(enabled: boolean) {
    this.showMinecraftSnapshots = enabled
  }

  backgroundHomePageSet(enabled: boolean) {
    this.backgroundHomePage = enabled
  }

  backgroundInstancePagesSet(enabled: boolean) {
    this.backgroundInstancePages = enabled
  }

  backgroundStorePageSet(enabled: boolean) {
    this.backgroundStorePage = enabled
  }

  backgroundSettingsPageSet(enabled: boolean) {
    this.backgroundSettingsPage = enabled
  }

  backgroundAccountPageSet(enabled: boolean) {
    this.backgroundAccountPage = enabled
  }

  backgroundDimmerSet(value: number) {
    this.backgroundDimmer = Math.max(0, Math.min(100, Math.round(value)))
  }

  developerModeSet(developerMode: boolean) {
    this.developerMode = developerMode
  }

  betaModeSet(enabled: boolean) {
    this.betaMode = enabled
  }

  quickActionShortcutSet(shortcut: string) {
    this.quickActionShortcut = shortcut
  }

  inventoryThemeSet(enabled: boolean) {
    this.inventoryTheme = enabled
  }

  dashboardHomeSet(enabled: boolean) {
    this.dashboardHome = enabled
  }

  discordPresenceSet(presence: boolean) {
    this.discordPresence = presence
  }

  globalFreeMemoryWhileGameRunningSet(enabled: boolean) {
    this.globalFreeMemoryWhileGameRunning = enabled
  }

  globalDisableHardwareAccelerationSet(enabled: boolean) {
    this.globalDisableHardwareAcceleration = enabled
  }

  themeSet(theme: 'dark' | 'light' | 'system') {
    this.theme = theme
  }

  localeSet(language: string) {
    this.locale = language
  }

  enableDedicatedGPUOptimizationSet(enabled: boolean) {
    this.enableDedicatedGPUOptimization = enabled
  }

  localesSet(languages: {
    locale: string
    name: string
  }[]) {
    this.locales = languages
  }

  httpProxySet(proxy: string) {
    this.httpProxy = proxy
  }

  curseforgeApiKeySet(key: string) {
    this.curseforgeApiKey = key
  }

  httpProxyEnabledSet(enabled: boolean) {
    this.httpProxyEnabled = enabled
  }

  allowPrereleaseSet(allowPrerelease: boolean) {
    if (typeof allowPrerelease === 'boolean') { this.allowPrerelease = allowPrerelease }
  }

  autoInstallOnAppQuitSet(autoInstallOnAppQuit: boolean) {
    if (typeof autoInstallOnAppQuit === 'boolean') this.autoInstallOnAppQuit = autoInstallOnAppQuit
  }

  updateStatusSet(updateStatus: 'ready' | 'none' | 'pending') {
    this.updateStatus = updateStatus
  }

  autoDownloadSet(autoDownload: boolean) {
    if (typeof autoDownload === 'boolean') this.autoDownload = autoDownload
  }

  updateInfoSet(updateInfo: ReleaseInfo) {
    if (typeof updateInfo === 'object') this.updateInfo = updateInfo
  }

  apiSetsPreferenceSet(apiSetsPreference: 'mojang' | 'bmcl' | '') {
    this.apiSetsPreference = apiSetsPreference
  }

  apiSetsSet(sets: { name: string; url: string }[]) {
    this.apiSets = sets
  }

  onlineSet(online: boolean) {
    this.online = online
  }

  maxSocketsSet(val: number) {
    this.maxSockets = Number(val)
  }

  maxAPISocketsSet(val: number) {
    this.maxAPISockets = val
  }

  disableTelemetrySet(disable: boolean) {
    this.disableTelemetry = disable
  }

  linuxTitlebarSet(enabled: boolean) {
    this.linuxTitlebar = enabled
  }

  windowTranslucentSet(enabled: boolean) {
    this.windowTranslucent = enabled
  }

  replaceNativesSet(replace: 'all' | 'legacy-only' | false) {
    this.replaceNatives = replace
  }

  globalResolutionSet(resolution: { width?: number; height?: number; fullscreen?: boolean; monitor?: string }) {
    this.globalResolution = resolution
  }

  diskFullErrorSet(diskFullError: boolean) {
    this.diskFullError = diskFullError
  }

  databaseReadySet(ready: boolean) {
    this.databaseReady = ready
  }

  corruptedResourceCountSet(count: number) {
    this.corruptedResourceCount = count
  }

  invalidGameDataPathSet(invalid: InvalidDirectoryErrorCode) {
    this.invalidGameDataPath = invalid
  }

  globalInstanceSetting(settings: {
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
  }) {
    this.globalMinMemory = settings.globalMinMemory
    this.globalMaxMemory = settings.globalMaxMemory
    this.globalAssignMemory = settings.globalAssignMemory
    this.globalJava = settings.globalJava
    this.globalVmOptions = settings.globalVmOptions
    this.globalMcOptions = settings.globalMcOptions
    this.globalFastLaunch = settings.globalFastLaunch
    this.globalHideLauncher = settings.globalHideLauncher
    this.globalFreeMemoryWhileGameRunning = settings.globalFreeMemoryWhileGameRunning ?? true
    this.globalDisableHardwareAcceleration = settings.globalDisableHardwareAcceleration ?? false
    this.globalShowLog = settings.globalShowLog
    this.globalDisableAuthlibInjector = settings.globalDisableAuthlibInjector
    this.globalDisableElyByAuthlib = settings.globalDisableElyByAuthlib
    this.globalPrependCommand = settings.globalPrependCommand
    this.globalPreExecuteCommand = settings.globalPreExecuteCommand
    this.globalEnv = settings.globalEnv
    this.globalResolution = settings.globalResolution
  }
}
