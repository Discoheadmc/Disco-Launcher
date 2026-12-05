import { pluginIconProtocol } from './pluginIconProtocol'
import { pluginDiscreteGPULinux } from './pluginDiscreteGPULinux'
import { pluginLinuxDisplay } from './pluginLinuxDisplay'
import { pluginPowerMonitor } from './pluginPowerMonitor'

import { pluginApiFallback } from '@xmcl/runtime/app/pluginApiFallback'
import { pluginCommonProtocol } from '@xmcl/runtime/app/pluginCommonProtocol'
import { pluginMediaProtocol } from '@xmcl/runtime/app/pluginMediaProtocol'
import { pluginCli } from '@xmcl/runtime/commands/pluginCli'
import { pluginCommandHost } from '@xmcl/runtime/commands/pluginCommandHost'
import { pluginEncodingWorker } from '@xmcl/runtime/encoding/pluginEncodingWorker'
import {
  pluginClientToken,
  pluginFlights,
  pluginGFW,
  pluginImageStorage,
  pluginLogConsumer,
  pluginTasks,
  pluginUncaughtError,
} from '@xmcl/runtime/infra/plugins'
import { pluginLaunchPrecheck } from '@xmcl/runtime/launch/pluginLaunchPrecheck'
import { pluginMarketProvider } from '@xmcl/runtime/market/pluginMarketProvider'
import { pluginNativeReplacer } from '@xmcl/runtime/nativeReplacer/pluginNativeReplacer'
import { pluginNetworkInterface } from '@xmcl/runtime/network/pluginNetworkInterface'
import { pluginUndiciLogger } from '@xmcl/runtime/network/pluginUndiciLogger'
import { pluginUserPlaytime } from '@xmcl/runtime/playTime/pluginUserPlaytime'
import { pluginResourceWorker } from '@xmcl/runtime/resource/pluginResourceWorker'
import { pluginCustomCapeInGame } from '@xmcl/runtime/launch/pluginCustomCapeInGame'
import { pluginResourcePackLink } from '@xmcl/runtime/resourcePack/pluginResourcePackLink'
import { pluginSaveWorker } from '@xmcl/runtime/save/pluginSaveWorker'
import { pluginServicesHandler } from '@xmcl/runtime/service/pluginServicesHandler'
import { pluginSettings } from '@xmcl/runtime/settings/pluginSettings'
import { pluginSetup } from '@xmcl/runtime/setup/pluginSetup'
import { pluginModrinthAccess } from '@xmcl/runtime/user/pluginModrinthAccess'
import { pluginOfficialUserApi } from '@xmcl/runtime/user/pluginOfficialUserApi'
import { pluginOffineUser } from '@xmcl/runtime/user/pluginOfflineUser'
import { pluginLocalYggdrasilHandler } from '@xmcl/runtime/user/pluginLocalYggdrasilHandler'
import { pluginUserTokenStorage } from '@xmcl/runtime/user/pluginUserTokenStorage'
import { pluginYggdrasilApi } from '@xmcl/runtime/user/pluginYggdrasilApi'

import { LauncherAppPlugin } from '~/app'
import { definedServices } from './definedServices'

function deferredPlugin(name: string, plugin: LauncherAppPlugin): LauncherAppPlugin {
  return (app, manifest) => {
    app.getLogger('DeferredPlugins').log(`Deferred plugin: ${name} (runs after app.whenReady)`)
    app.waitEngineReady().then(() => plugin(app, manifest))
  }
}

export const definedPlugins: LauncherAppPlugin[] = [
  pluginCommandHost({ services: definedServices }),
  pluginCli,
  pluginPowerMonitor,
  pluginIconProtocol,
  pluginApiFallback,
  deferredPlugin('pluginResourceWorker', pluginResourceWorker),
  deferredPlugin('pluginEncodingWorker', pluginEncodingWorker),
  deferredPlugin('pluginSaveWorker', pluginSaveWorker),
  pluginSetup,
  pluginLaunchPrecheck,
  pluginLinuxDisplay,
  pluginDiscreteGPULinux,
  pluginUncaughtError,
  pluginNativeReplacer,
  pluginMarketProvider,

  pluginMediaProtocol,
  pluginResourcePackLink,
  pluginCustomCapeInGame,
  pluginUserPlaytime,
  pluginClientToken,
  pluginServicesHandler(definedServices),
  pluginLogConsumer,
  pluginSettings,
  pluginGFW,
  pluginTasks,
  pluginImageStorage,
  pluginFlights,
  pluginNetworkInterface,
  pluginUserTokenStorage,
  pluginOfficialUserApi,
  pluginOffineUser,
  pluginYggdrasilApi,
  pluginLocalYggdrasilHandler,
  pluginUndiciLogger,

  pluginModrinthAccess,

  pluginCommonProtocol,
]
