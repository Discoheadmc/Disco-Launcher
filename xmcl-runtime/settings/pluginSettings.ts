import { SettingSchema, Settings } from '@xmcl/runtime-api'
import { AggregateExecutor } from '@xmcl/utils'
import { readJson, writeJson } from 'fs-extra'
import { join } from 'path'
import { LauncherAppPlugin } from '~/app'
import { ServiceStateManager } from '~/service'
import { kSettings } from './settings'

export const pluginSettings: LauncherAppPlugin = async (app) => {
  const stateManager = await app.registry.get(ServiceStateManager)
  const state = stateManager.registerStatic(new Settings(), 'settings')
  const logger = app.getLogger('Settings')
  const settingJsonPath = join(app.appDataPath, 'setting.json')

  const saver = new AggregateExecutor<void, void>(() => { }, async () => {
    const data = SettingSchema.parse(state)
    try {
      await writeJson(settingJsonPath, data, { spaces: 2 })
    } catch (e) {
      logger.warn(`Fail to save ${settingJsonPath}`)
      logger.warn(e as Error)
    }
  }, 1000)

  app.registryDisposer(async () => {
    return saver.flush()
  })

  const DEFAULT_LOCALE = 'tr'

  const normalizeLocale = (locale: string) => {
    if (!locale) {
      return process.env.XMCL_E2E ? 'en' : DEFAULT_LOCALE
    }
    if (locale.startsWith('en')) {
      locale = 'en'
    }
    return locale
  }

  readJson(settingJsonPath).catch(() => ({})).then((rawData) => {
    const data = SettingSchema.parse(rawData)

    if (data.betaMode === undefined) {
      const isFreshInstall = Object.keys(rawData as Record<string, unknown>).length === 0
      data.betaMode = isFreshInstall ? false : (data.inventoryTheme || data.dashboardHome)
    }

    data.locale = normalizeLocale(data.locale)
    state.config(data)
  }).catch((e) => {
    logger.error(e)
    const data = SettingSchema.parse({})
    data.locale = normalizeLocale(data.locale)
    state.config(data)
  }).finally(() => {
    app.registry.register(kSettings, state)
    state.subscribeAll(() => {
      saver.push()
    })
  })
}
