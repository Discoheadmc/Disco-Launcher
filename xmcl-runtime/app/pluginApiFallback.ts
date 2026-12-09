import type { LauncherAppPlugin } from './LauncherAppPlugin'
import type { Handler } from './LauncherProtocolHandler'
import { CurseforgeV1Client } from '@xmcl/curseforge'
import { kSettings } from '~/settings/settings'

export const pluginApiFallback: LauncherAppPlugin = (app) => {
  const logger = app.getLogger('ApiFallback')

  let currentKey = ''
  const handler: Handler = ({ request }) => {
    if (currentKey && request.url.host === 'api.curseforge.com') {
      request.headers['x-api-key'] = request.headers['x-api-key'] || currentKey
    }
  }
  app.protocol.registerHandler('https', handler)

  const applyKey = (key: string) => {
    const trimmed = (key || '').trim()
    currentKey = trimmed

    app.registry.get(CurseforgeV1Client).then((client) => {
      if (trimmed) {
        client.headers['x-api-key'] = trimmed
      } else {
        delete client.headers['x-api-key']
      }
    }).catch(() => undefined)
  }

  const fallback = process.env.CURSEFORGE_API_KEY || ''
  if (fallback) {
    applyKey(fallback)
  }

  app.registry.get(kSettings).then((state) => {
    let last = ''
    const sync = () => {
      const key = (state.curseforgeApiKey || '').trim()
      if (key === last) return
      last = key
      applyKey(key || fallback)
      if (key) {
        logger.log('Applied user CurseForge API key from settings')
      } else if (fallback) {
        logger.log('No user CurseForge API key; keeping the bundled fallback')
      } else {
        logger.log('Cleared user CurseForge API key')
      }
    }
    sync()
    state.subscribeAll(sync)
  }).catch((e) => {
    logger.warn('Failed to watch settings for the CurseForge API key')
    logger.warn(e as Error)
  })
}
