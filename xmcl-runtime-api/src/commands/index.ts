export * from './types'
export * from './registry'
export * from './marketRef'
export * from './cli'
export * from './instance'
export * from './user'
export * from './install'

import { registerInstallCommands } from './install'
import { registerInstanceCommands } from './instance'
import { registerUserCommands } from './user'

export function registerBuiltinCommands() {
  registerInstanceCommands()
  registerUserCommands()
  registerInstallCommands()
}
