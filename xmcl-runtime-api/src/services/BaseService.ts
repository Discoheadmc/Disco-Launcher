import { GenericEventEmitter } from '../events'
import { Exception } from '../entities/exception'
import { LauncherProfile } from '../entities/launcherProfile'
import { Platform } from '../entities/platform'
import { Settings } from '../entities/setting'
import { SharedState } from '../util/SharedState'
import { ServiceKey } from './Service'

export interface MigrateOptions {
  destination: string
}

export class LauncherProfileState implements LauncherProfile {
  profiles = {}
  clientToken = ''
  authenticationDatabase = {}
  settings = {}
  selectedUser = {}
}

export interface Environment extends Platform {
  env: 'raw' | 'appx' | 'appimage' | string
  version: string
  build: number

  region: string

  gfw: boolean

  gpu: boolean

  steamDeck: boolean
}

export interface NetworkStatus {
  pools: Record<string, PoolStats>
  downloadSpeed: number
}

export interface SystemInfo {
  operatingSystem: {
    name: string
    platform: Platform['os']
    release: string
    arch: string
  }
  cpu: {
    model: string
    logicalCores: number
    speedMHz: number
  }
  memory: {
    totalBytes: number
    freeBytes: number
  }
  disk?: {
    totalBytes: number
    freeBytes: number
  }
  gpus: Array<{
    active?: boolean
    vendorId: number
    deviceId: number
    name?: string
    driverVendor?: string
    driverVersion?: string
  }>
}

export interface PoolStats {
  connected: number
  free: number
  pending: number
  queued: number
  running: number
  size: number
}

export type InvalidDirectoryErrorCode = 'bad' | 'invalidchar' | 'nondictionary' | 'noperm' | 'exists' | 'lowspace' | 'longpath' | 'programfiles' | 'minecraft' | undefined

export const DATA_ROOT_WARNING_CODES = ['exists', 'lowspace', 'longpath', 'programfiles', 'minecraft']

export interface BaseServiceEventMap {
  'network-status-activity': boolean
}

export interface BaseService extends GenericEventEmitter<BaseServiceEventMap> {
  getNetworkStatus(): Promise<NetworkStatus>

  destroyPool(origin: string): Promise<void>

  validateDataDictionary(path: string): Promise<InvalidDirectoryErrorCode>

  getSessionId(): Promise<string>

  getDeviceId(): Promise<string>

  getSettings(): Promise<SharedState<Settings>>

  makeDesktopShortcut(): Promise<boolean>

  addSteamShortcut(): Promise<boolean>
  getEnvironment(): Promise<Environment>
  handleUrl(url: string): Promise<boolean>
  showItemInDirectory: (path: string) => void
  openDirectory: (path: string) => Promise<boolean>
  quitAndInstall(): Promise<void>
  checkUpdate(): Promise<void>
  downloadUpdate(): Promise<void>
  quit(): void
  exit(code?: number | undefined): void
  reportItNow(options: { destination: string }): Promise<void>
  getGameDataDirectory(): Promise<string>
  getDesktopDirectory(): Promise<string>
  migrate(options: MigrateOptions): Promise<void>

  getMemoryStatus(): Promise<{ total: number; free: number }>

  getSystemInfo(diskPath?: string): Promise<SystemInfo>
}

export type MigrationExceptions = {
  type: 'migrationInvalidDestiantion'
  code: InvalidDirectoryErrorCode
  destination: string
}

export class MigrationException extends Exception<MigrationExceptions> { }

export class CancelledException extends Exception<{
  type: 'cancelled'
}> { }

export const BaseServiceKey: ServiceKey<BaseService> = 'BaseService'
