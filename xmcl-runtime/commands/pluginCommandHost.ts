import { registerBuiltinCommands } from '@xmcl/runtime-api'
import { LauncherAppPlugin } from '../app'
import { BackendCommandHost, ServiceLocator, createServiceLocator } from './BackendCommandHost'
import type { ServiceConstructor } from '../service/Service'
import { kCommandHost } from './kCommandHost'

export interface PluginCommandHostOptions {
  services: ReadonlyArray<ServiceConstructor>
}

export const pluginCommandHost = (opts: PluginCommandHostOptions): LauncherAppPlugin => async (app) => {
  registerBuiltinCommands()
  const locator: ServiceLocator = createServiceLocator(opts.services)
  const host = new BackendCommandHost({
    app,
    serviceLocator: locator,
    logger: app.getLogger('CommandHost'),
  })
  app.registry.register(kCommandHost, host)
}
