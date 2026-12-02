import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { AppManifest, SettingSchema, Settings, SharedState } from '@xmcl/runtime-api'
import { join } from 'path'
import * as fsExtra from 'fs-extra'

vi.mock('fs-extra', () => ({
  readJson: vi.fn(),
  writeJson: vi.fn(),
}))

vi.mock('~/service', () => ({
  ServiceStateManager: class MockServiceStateManager {
    registerStatic<T>(state: T, key: string) {
      return state
    }
  },
}))

describe('pluginSettings', () => {
  let mockApp: any
  let mockManifest: AppManifest
  let mockState: SharedState<Settings>
  let mockLogger: any
  let subscribeCallback: (() => void) | null = null
  let registeredDisposer: (() => Promise<void>) | null = null

  beforeEach(() => {
    vi.clearAllMocks()
    subscribeCallback = null
    registeredDisposer = null

    mockLogger = {
      error: vi.fn(),
      warn: vi.fn(),
      info: vi.fn(),
    }

    const settings = new Settings()
    mockState = Object.assign(settings, {
      id: 'settings',
      subscribeAll: vi.fn((cb: () => void) => {
        subscribeCallback = cb
      }),
      subscribe: vi.fn(),
      unsubscribe: vi.fn(),
      unsubscribeAll: vi.fn(),
      revalidate: vi.fn(),
    }) as unknown as SharedState<Settings>

    mockManifest = {} as AppManifest

    mockApp = {
      appDataPath: '/mock/app/data',
      registry: {
        get: vi.fn().mockResolvedValue({
          registerStatic: vi.fn().mockReturnValue(mockState),
        }),
        register: vi.fn(),
      },
      getLogger: vi.fn().mockReturnValue(mockLogger),
      registryDisposer: vi.fn((disposer: () => Promise<void>) => {
        registeredDisposer = disposer
      }),
      host: {
        getLocale: vi.fn().mockReturnValue('en-US'),
      },
    }
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('should load settings from setting.json', async () => {
    const mockSettings: SettingSchema = SettingSchema.parse({
      locale: 'zh-CN',
      autoDownload: true,
      theme: 'light',
      maxSockets: 32,
    })

    vi.mocked(fsExtra.readJson).mockResolvedValue(mockSettings)

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(fsExtra.readJson).toHaveBeenCalledWith(join('/mock/app/data', 'setting.json'))
  })

  test('should default to Turkish (tr) when no locale is set', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({})

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.locale).toBe('tr')
  })

  test('should normalize English locale to "en"', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({ locale: 'en-GB' })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.locale).toBe('en')
  })

  test('should handle missing setting.json gracefully', async () => {
    vi.mocked(fsExtra.readJson).mockRejectedValue(new Error('File not found'))

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })
    
    expect(mockState.locale).toBe('tr')
    expect(mockState.theme).toBe('dark')
    expect(mockState.developerMode).toBe(false)
    expect(mockState.autoDownload).toBe(false)
    expect(mockState.httpProxy).toBe('')
    expect(mockState.httpProxyEnabled).toBe(false)
    expect(mockState.globalHideLauncher).toBe(true)
    expect(mockState.discordPresence).toBe(false)
    expect(mockState.enableDedicatedGPUOptimization).toBe(true)
  })

  test('should save settings when state changes', async () => {
    vi.useFakeTimers()
    vi.mocked(fsExtra.readJson).mockResolvedValue({})
    vi.mocked(fsExtra.writeJson).mockResolvedValue(undefined)

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(subscribeCallback).not.toBeNull()
    })

    subscribeCallback!()

    await vi.advanceTimersByTimeAsync(1100)

    expect(fsExtra.writeJson).toHaveBeenCalledWith(
      join('/mock/app/data', 'setting.json'),
      expect.any(Object),
      { spaces: 2 },
    )
  })

  test('should flush pending saves on dispose', async () => {
    vi.useFakeTimers()
    vi.mocked(fsExtra.readJson).mockResolvedValue({})
    vi.mocked(fsExtra.writeJson).mockResolvedValue(undefined)

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(subscribeCallback).not.toBeNull()
    })

    subscribeCallback!()

    expect(registeredDisposer).not.toBeNull()
    await registeredDisposer!()

    expect(fsExtra.writeJson).toHaveBeenCalled()
  })

  test('should not propagate writeJson failure as unhandled rejection', async () => {
    vi.useFakeTimers()
    vi.mocked(fsExtra.readJson).mockResolvedValue({})
    const epermErr: any = new Error("EPERM: operation not permitted, open 'setting.json'")
    epermErr.code = 'EPERM'
    vi.mocked(fsExtra.writeJson).mockRejectedValue(epermErr)

    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    try {
      const { pluginSettings } = await import('./pluginSettings')
      await pluginSettings(mockApp, mockManifest)
      await vi.waitFor(() => { expect(subscribeCallback).not.toBeNull() })

      subscribeCallback!()
      await vi.advanceTimersByTimeAsync(1100)

      expect(fsExtra.writeJson).toHaveBeenCalled()
      expect(mockLogger.warn).toHaveBeenCalled()
      expect(unhandled).not.toHaveBeenCalled()
    } finally {
      process.off('unhandledRejection', unhandled)
    }
  })



  test('should log error when settings parsing fails', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({ invalidField: 'invalid' })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockApp.registry.register).toHaveBeenCalled()
  })

  test('should re-normalize malformed setting json to valid settings object', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({
      locale: '', // empty locale will use host locale
      autoDownload: false,
      theme: 'dark',
      maxSockets: 32,
      unknownField: 'should be ignored', // extra fields are stripped
      globalVmOptions: [], // valid array
    })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.locale).toBe('tr')
    expect(mockState.theme).toBe('dark')
    expect(mockState.autoDownload).toBe(false)
    expect(mockState.maxSockets).toBe(32)
    expect(mockState.globalVmOptions).toEqual([])
    expect(mockState.developerMode).toBe(false)
    expect(mockState.discordPresence).toBe(false)
  })

  test('should salvage valid fields and use defaults for invalid fields', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({
      locale: 12345, // invalid - should be string, will use default
      theme: 'light', // valid - should be preserved
      maxSockets: 128, // valid - should be preserved
      developerMode: 'yes', // invalid - should be boolean, will use default
      httpProxy: 'http://proxy.example.com', // valid - should be preserved
    })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.theme).toBe('light')
    expect(mockState.maxSockets).toBe(128)
    expect(mockState.httpProxy).toBe('http://proxy.example.com')

    expect(mockState.locale).toBe('tr')
    expect(mockState.developerMode).toBe(false)
  })

  test('should use default settings when json has invalid types and parsing throws', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({
      locale: 12345, // should be string - causes parse error
      theme: { invalid: 'object' }, // should be enum string
    })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.locale).toBe('tr')
    expect(mockState.theme).toBe('dark')
    expect(mockState.developerMode).toBe(false)
  })

  test('should save correct content when developerMode changes from false to true', async () => {
    vi.useFakeTimers()
    vi.mocked(fsExtra.readJson).mockResolvedValue({ developerMode: false })
    vi.mocked(fsExtra.writeJson).mockResolvedValue(undefined)

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(subscribeCallback).not.toBeNull()
    })

    mockState.developerMode = true

    subscribeCallback!()

    await vi.advanceTimersByTimeAsync(1100)

    expect(fsExtra.writeJson).toHaveBeenCalledWith(
      join('/mock/app/data', 'setting.json'),
      {
        locale: 'tr',
        autoDownload: false,
        autoInstallOnAppQuit: true,
        allowPrerelease: false,
        apiSetsPreference: '',
        apiSets: [{ name: 'bmcl', url: 'https://bmclapi2.bangbang93.com' }],
        httpProxy: '',
        httpProxyEnabled: false,
        theme: 'dark',
        maxSockets: 16,
        maxAPISockets: 16,
        curseforgeApiKey: '',
        replaceNatives: 'legacy-only',
        globalMinMemory: 0,
        globalMaxMemory: 0,
        globalAssignMemory: false,
        globalJava: '',
        globalVmOptions: [],
        globalMcOptions: [],
        globalFastLaunch: false,
        globalHideLauncher: true,
        globalFreeMemoryWhileGameRunning: true,
        globalDisableHardwareAcceleration: false,
        globalShowLog: false,
        globalDisableAuthlibInjector: false,
        globalDisableElyByAuthlib: false,
        globalPrependCommand: '',
        globalPreExecuteCommand: '',
        globalEnv: {},
        discordPresence: false,
        developerMode: true,
        disableTelemetry: true,
        linuxTitlebar: false,
        betaMode: true, // Disco Launcher: migrated on for this pre-Beta-Mode file
        dashboardHome: true,
        inventoryTheme: true,
        enableDedicatedGPUOptimization: true,
        windowTranslucent: false,
        quickActionShortcut: '',
        globalResolution: {},
        showMinecraftSnapshots: false,
        backgroundHomePage: false,
        backgroundInstancePages: false,
        backgroundStorePage: false,
        backgroundSettingsPage: false,
        backgroundAccountPage: false,
        backgroundDimmer: 50,
      },
      { spaces: 2 },
    )
  })

  test('should persist default value instead of malformed value when saving', async () => {
    vi.useFakeTimers()
    vi.mocked(fsExtra.readJson).mockResolvedValue({})
    vi.mocked(fsExtra.writeJson).mockResolvedValue(undefined)

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(subscribeCallback).not.toBeNull()
    })

    // Simulate user setting malformed values directly to the state object
    // These would be invalid according to the schema
    ;(mockState as any).theme = 'invalid-theme'
    ;(mockState as any).maxSockets = 'not-a-number'
    ;(mockState as any).globalVmOptions = 'not-an-array'

    subscribeCallback!()

    await vi.advanceTimersByTimeAsync(1100)

    expect(fsExtra.writeJson).toHaveBeenCalledWith(
      join('/mock/app/data', 'setting.json'),
      {
        locale: 'tr',
        autoDownload: false,
        autoInstallOnAppQuit: true,
        allowPrerelease: false,
        apiSetsPreference: '',
        apiSets: [{ name: 'bmcl', url: 'https://bmclapi2.bangbang93.com' }],
        httpProxy: '',
        httpProxyEnabled: false,
        theme: 'dark', // default value, not 'invalid-theme'
        maxSockets: 16, // default value, not 'not-a-number'
        maxAPISockets: 16,
        curseforgeApiKey: '',
        replaceNatives: 'legacy-only',
        globalMinMemory: 0,
        globalMaxMemory: 0,
        globalAssignMemory: false,
        globalJava: '',
        globalVmOptions: [], // default value, not 'not-an-array'
        globalMcOptions: [],
        globalFastLaunch: false,
        globalHideLauncher: true,
        globalFreeMemoryWhileGameRunning: true,
        globalDisableHardwareAcceleration: false,
        globalShowLog: false,
        globalDisableAuthlibInjector: false,
        globalDisableElyByAuthlib: false,
        globalPrependCommand: '',
        globalPreExecuteCommand: '',
        globalEnv: {},
        discordPresence: false,
        developerMode: false,
        disableTelemetry: true,
        linuxTitlebar: false,
        enableDedicatedGPUOptimization: true,
        windowTranslucent: false,
        quickActionShortcut: '',
        globalResolution: {},
        betaMode: false, // Disco Launcher: fresh install (empty settings file)
        dashboardHome: true,
        inventoryTheme: true,
        showMinecraftSnapshots: false,
        backgroundHomePage: false,
        backgroundInstancePages: false,
        backgroundStorePage: false,
        backgroundSettingsPage: false,
        backgroundAccountPage: false,
        backgroundDimmer: 50,
      },
      { spaces: 2 },
    )
  })

  test('should migrate an existing install to Beta Mode on', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({
      locale: 'tr',
      inventoryTheme: true,
      dashboardHome: true,
    })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.betaMode).toBe(true)
  })

  test('should migrate an existing install with both layout features off to Beta Mode off', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({
      locale: 'tr',
      inventoryTheme: false,
      dashboardHome: false,
    })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.betaMode).toBe(false)
  })

  test('should keep Beta Mode off on a fresh install', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({})

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.betaMode).toBe(false)
  })

  test('should preserve an explicit betaMode value', async () => {
    vi.mocked(fsExtra.readJson).mockResolvedValue({
      locale: 'tr',
      betaMode: false,
      inventoryTheme: true,
      dashboardHome: true,
    })

    const { pluginSettings } = await import('./pluginSettings')
    await pluginSettings(mockApp, mockManifest)

    await vi.waitFor(() => {
      expect(mockApp.registry.register).toHaveBeenCalled()
    })

    expect(mockState.betaMode).toBe(false)
  })
})
