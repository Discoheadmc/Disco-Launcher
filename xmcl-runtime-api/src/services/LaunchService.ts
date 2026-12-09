import { Exception } from '../entities/exception'
import { UserProfile } from '../entities/user.schema'
import { GenericEventEmitter } from '../events'
import { AUTHORITY_DEV } from '../util/authority'
import { ServiceKey } from './Service'

interface LaunchServiceEventMap {
  'minecraft-window-ready': { pid: number; launchId: string }
  'minecraft-start': {
    pid: number
    launchId: string
    version: string
    minecraft: string
    forge: string
    fabricLoader: string
  } & LaunchOptions
  'minecraft-exit': LaunchOptions & {
    pid: number
    launchId: string
    code?: number
    signal?: string
    duration: number
    crashReport?: string
    crashReportLocation?: string
    errorLog: string
    stdLog?: string
    elyByAuthlibReplaced?: boolean
    elyByMinecraftVersion?: string
  }
  'minecraft-stdout': { pid: number; stdout: string }
  'minecraft-stderr': { pid: number; stderr: string }
  'error': LaunchException | Error
}

export interface LaunchOptions {
  operationId?: string
  version: string
  gameDirectory: string
  side?: 'client' | 'server'
  user: UserProfile
  java: string
  server?: {
    host: string
    port?: number
  }
  world?: string
  yggdrasilAgent?: {
    jar: string
    server: string
    prefetched?: string
  }
  hideLauncher?: boolean
  showLog?: boolean
  launcherName?: string
  launcherBrand?: string
  maxMemory?: number
  minMemory?: number
  skipAssetsCheck?: boolean
  vmOptions?: string[]
  mcOptions?: string[]
  prependCommand?: string
  preExecuteCommand?: string
  env?: Record<string, string>

  disableElyByAuthlib?: boolean

  nogui?: boolean

  resolution?: { width?: number; height?: number; fullscreen?: boolean; monitor?: string }
}

export interface GameProcess {
  pid: number
  launchId: string
  ready: boolean
  side: 'client' | 'server'
  options: LaunchOptions
}

export interface CreateLaunchShortcutOptions {
  instancePath: string
  userId: string
  destination: string
  icon?: string
}

export interface LaunchService extends GenericEventEmitter<LaunchServiceEventMap> {
  generateArguments(options: LaunchOptions): Promise<string[]>
  launch(options: LaunchOptions): Promise<number | undefined>
  kill(pid: number, force?: boolean): Promise<void>
  getGameProcess(pid: number): Promise<GameProcess | undefined>
  getGameProcesses(): Promise<GameProcess[]>
  createLaunchShortcut(options: CreateLaunchShortcutOptions): Promise<void>
}

export type LaunchExceptions = {
  type: 'launchNoVersionInstalled'
  options?: LaunchOptions
} | {
  type: 'launchSpawnProcessFailed'
} | {
  type: 'launchNoProperJava'
  javaPath: string
} | {
  type: 'launchInvalidJavaPath'
  javaPath: string
} | {
  type: 'launchJavaNoPermission'
  javaPath: string
} | {
  type: 'launchBadVersion'
  version: string
} | {
  type: 'launchPreExecuteCommandFailed'
  command: string
  error?: string
} | {
  type: 'launchLinuxDisplayUnavailable'
  reason: 'no-graphical-session' | 'xwayland-missing' | 'xwayland-not-running' | 'environment-missing' | 'sandbox-denied'
}

export class LaunchException extends Exception<LaunchExceptions> {
  static readonly exceptionName = 'LaunchException'
}

export const LaunchServiceKey: ServiceKey<LaunchService> = 'LaunchService'
