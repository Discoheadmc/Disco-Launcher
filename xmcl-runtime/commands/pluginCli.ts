import { readdir } from 'fs-extra'
import { join } from 'path'
import { LauncherAppPlugin } from '../app'
import { kCommandHost } from './kCommandHost'
import { runCli, shouldDeferWindow } from './cliDriver'

async function countMods(instancePath: string): Promise<number> {
  try {
    const entries = await readdir(join(instancePath, 'mods'))
    return entries.length
  } catch {
    return 0
  }
}

async function enrichInput(commandId: string, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (commandId === 'instance.launch' && input.modCount === undefined) {
    const inst = typeof input.instance === 'string' ? input.instance : ''
    if (inst) input.modCount = await countMods(inst)
  }
  return input
}

export const pluginCli: LauncherAppPlugin = async (app) => {
  const logger = app.getLogger('Cli')
  const hostPromise = app.registry.get(kCommandHost)

  hostPromise.then((host) => {
    if (shouldDeferWindow(process.argv, host.registry)) {
      app.deferredWindowOpen = true
    }
  }).catch(() => { /* host not ready — leave deferredWindowOpen as-is */ })

  app.waitEngineReady().then(async () => {
    try {
      const host = await hostPromise
      const result = await runCli(host, { logger, enrichInput })
      if (result.handled && app.deferredWindowOpen) {
        app.controller.requireFocus()
      }
    } catch (e) {
      logger.error(e as Error)
    }
  })

  app.on('second-instance', async (argv) => {
    try {
      const host = await hostPromise
      await runCli(host, { argv, logger, enrichInput })
    } catch (e) {
      logger.error(e as Error)
    }
  })
}
