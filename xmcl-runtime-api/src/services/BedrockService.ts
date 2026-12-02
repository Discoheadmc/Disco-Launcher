import { Exception, ExceptionBase } from '../entities/exception'
import { ServiceKey } from './Service'
import { Task } from '../task'

export const MINECRAFT_BEDROCK_PACKAGE_FAMILY = 'Microsoft.MinecraftUWP_8wekyb3d8bbwe'

export const MINECRAFT_BEDROCK_PREVIEW_PACKAGE_FAMILY = 'Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe'

export const MINECRAFT_BEDROCK_STORE_PRODUCT_ID = '9NBLGGH2JHXJ'

export type BedrockVersionType = 'release' | 'beta' | 'preview'

export interface BedrockVersion {
  version: string
  updateIdentity: string
  type: BedrockVersionType
}

export interface BedrockInstalledVersion {
  version: string
  type: BedrockVersionType
  path: string
  active: boolean
}

export interface BedrockInstallation {
  installed: boolean
  version: string
  packageFullName: string
  aumid: string
}

export interface BedrockStoragePaths {
  dataPath: string
  logsPath: string
}

export interface InstallBedrockTask extends Task {
  type: 'installBedrock'
}

export interface InstallBedrockVersionTask extends Task {
  type: 'installBedrockVersion'
  version: string
}

export interface BedrockExceptions extends ExceptionBase {
  type: 'bedrockUnsupportedPlatform' | 'bedrockNotInstalled' | 'bedrockLaunchFailed' | 'bedrockInstallFailed'
  /**
   * Registering an extracted (loose/unsigned) package requires Windows
   * Developer Mode to be enabled.
   */
  | 'bedrockDeveloperModeRequired'
  /**
   * Failed to resolve the download URL from the Microsoft delivery service.
   * For beta/preview versions this usually means the signed-in Microsoft
   * account is not subscribed to the beta programme.
   */
  | 'bedrockDownloadUrlUnavailable'
  /**
   * Failed to register the extracted package with Windows.
   */
  | 'bedrockRegisterFailed'
  /**
   * The requested version was not found in the local extracted versions.
   */
  | 'bedrockVersionNotFound'
}

export class BedrockException extends Exception<BedrockExceptions> {
  name = 'BedrockException'
}

export interface BedrockService {
  isSupported(): Promise<boolean>

  getInstallation(): Promise<BedrockInstallation>

  getStoragePaths(): Promise<BedrockStoragePaths | undefined>

  install(): Promise<void>

  launch(): Promise<void>
  isRunning(): Promise<boolean>
  killGame(): Promise<void>

  getVersionList(force?: boolean): Promise<BedrockVersion[]>

  getInstalledVersions(): Promise<BedrockInstalledVersion[]>

  installVersion(version: BedrockVersion): Promise<void>

  removeVersion(version: string): Promise<void>

  switchVersion(version: string): Promise<void>

  launchVersion(version: string): Promise<void>

  isDeveloperModeEnabled(): Promise<boolean>

  enableDeveloperMode(): Promise<void>
}

export const BedrockServiceKey: ServiceKey<BedrockService> = 'BedrockService'
