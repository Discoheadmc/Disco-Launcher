import type { JavaVersion, ResolvedLibrary, ResolvedVersion, Version } from '@xmcl/core'
import type { Java } from '../entities/java.schema'
import type {
  InstanceVersionInstallResult,
  InstallIssue,
  InstallProfile,
  LabyModManifest,
  MinecraftTrackerEvents,
  MinecraftVersion,
  OptifineTrackerEvents,
} from '@xmcl/installer'
import {
  AssetsTrackerEvents,
  ForgeTrackerEvents,
  JavaRuntimeTrackerEvents,
  LibrariesTrackerEvents,
  ZuluTrackerEvents,
} from '@xmcl/installer'
import { OptifineVersion } from '../entities/version'
import { SubState, Task, Tasks } from '../task'
import { ServiceKey } from './Service'

export interface InstallJavaTask extends Task {
  type: 'installJre'
  version: number
  substate:
    | SubState<ZuluTrackerEvents, 'zulu-java.download'>
    | SubState<ZuluTrackerEvents, 'zulu-java.extract'>
    | SubState<JavaRuntimeTrackerEvents, 'java-runtime.file'>
    | SubState<JavaRuntimeTrackerEvents, 'java-runtime.json'>
}

export interface InstallForgeTask extends Task {
  type: 'installForge'
  version: string
  mcversion: string
  substate:
    | SubState<ForgeTrackerEvents, 'forge.installer'>
    | SubState<ForgeTrackerEvents, 'libraries'>
    | SubState<ForgeTrackerEvents, 'postprocess'>
}

export interface InstallAssetsTask extends Task {
  type: 'installAssets'
  version: string
  substate:
    | SubState<AssetsTrackerEvents, 'assets.assets'>
    | SubState<AssetsTrackerEvents, 'assets.logConfig'>
    | SubState<AssetsTrackerEvents, 'assets.assetIndex'>
}

export interface InstallLibrariesTask extends Task {
  type: 'installLibraries'
  substate: SubState<LibrariesTrackerEvents, 'libraries'>
}

export interface InstallMinecraftTask extends Task {
  type: 'installVersion'
  version: string
  substate:
    | SubState<MinecraftTrackerEvents, 'version.json'>
    | SubState<MinecraftTrackerEvents, 'version.jar'>
}

export interface InstallNeoForgeTask extends Task {
  type: 'installNeoForge'
  version: string
  minecraft: string
  substate:
    | SubState<ForgeTrackerEvents, 'forge.installer'>
    | SubState<ForgeTrackerEvents, 'libraries'>
    | SubState<ForgeTrackerEvents, 'postprocess'>
}

export interface InstallFabricTask extends Task {
  type: 'installFabric'
  loader: string
  minecraft: string
  substate: undefined
}

export interface InstallQuiltTask extends Task {
  type: 'installQuilt'
  version: string
  minecraft: string
  substate: undefined
}

export interface InstallOptifineTask extends Task {
  type: 'installOptifine'
  version: string
  minecraft: string
  substate:
    | SubState<OptifineTrackerEvents, 'optifine.unpack'>
    | SubState<LibrariesTrackerEvents, 'libraries'>
}

export interface InstallLabyModTask extends Task {
  type: 'installLabyMod'
  version: string
  minecraft: string
  substate: SubState<LibrariesTrackerEvents, 'libraries'>
}

export interface ReinstallTask extends Task {
  type: 'reinstall'
  version: string
  substate:
    | SubState<MinecraftTrackerEvents, 'version.json'>
    | SubState<ForgeTrackerEvents, 'forge.installer'>
    | SubState<ForgeTrackerEvents, 'postprocess'>
    | SubState<MinecraftTrackerEvents, 'version.jar'>
    | SubState<LibrariesTrackerEvents, 'libraries'>
    | SubState<AssetsTrackerEvents, 'assets.assets'>
    | SubState<AssetsTrackerEvents, 'assets.logConfig'>
    | SubState<AssetsTrackerEvents, 'assets.assetIndex'>
}

export interface InstallProfileTask extends Task {
  type: 'installProfile'
  version: string
  substate:
    | SubState<ForgeTrackerEvents, 'forge.installer'>
    | SubState<ForgeTrackerEvents, 'libraries'>
    | SubState<ForgeTrackerEvents, 'postprocess'>
}

interface ProgressTracker {
  url: string
  total: number
  acceptRanges: boolean
  progress: number
  speed: number
}

export function getDownloadProgress(task: Tasks): ProgressTracker | undefined {
  if ('substate' in task) {
    if (task.substate && typeof task.substate === 'object' && 'download' in task.substate) {
      return task.substate.download as ProgressTracker
    }
  }
  return undefined
}
export interface InstallOptifineOptions extends OptifineVersion {
  forgeVersion?: string
  inheritFrom?: string

  java?: string
}

export interface InstallOptifineAsModOptions extends OptifineVersion {
  instancePath: string
}

export interface InstallQuiltOptions {
  version: string

  minecraftVersion: string

  side?: 'client' | 'server'

  base?: string
}

export interface RefreshForgeOptions {
  force?: boolean
  mcversion: string
}

export interface Asset {
  name: string
  size: number
  hash: string
}

export interface InstallForgeOptions {
  installer?: {
    sha1?: string
    path: string
  }
  mcversion: string
  version: string

  java?: string

  side?: 'client' | 'server'

  root?: string

  base?: string
}

export interface InstallProfileOptions {
  profile: InstallProfile

  version?: string

  side?: 'client' | 'server'

  java?: string
}

export interface InstallNeoForgedOptions {
  minecraft: string
  version: string
  java?: string

  side?: 'client' | 'server'

  base?: string
}

export interface InstallFabricOptions {
  yarn?: string
  loader: string
  minecraft: string

  side?: 'client' | 'server'

  base?: string
}

export type InstallableLibrary = Version.Library | ResolvedLibrary

export interface GetQuiltVersionListOptions {
  minecraftVersion?: string
  force?: boolean
}

export interface InstallLabyModOptions {
  manifest: LabyModManifest
  minecraftVersion: string
  environment?: string
}

export interface InstallAssetsForVersionOptions {
  version: string
  fallbackVersionMetadata?: MinecraftVersion[]
}

export interface InstallDependenciesOptions {
  version: string
  side?: 'client' | 'server'
}

export interface ReinstallOptions {
  version: string
  side?: 'client' | 'server'
}

export interface InstallAssetsOptions {
  assets: Asset[]
  key?: string
  force?: boolean
}

export interface InstallMinecraftOptions {
  meta: MinecraftVersion
  side?: 'client' | 'server'
  installJar?: boolean
}

export interface InstallMinecraftJarOptions {
  version: string
  side?: 'client' | 'server'
}

export interface InstallLibrariesOptions {
  libraries: InstallableLibrary[]
  version?: string
  force?: boolean
}

export interface DiagnoseOptions {
  version: string
  side: 'client' | 'server'
}

export interface MarkVersionInstallationOptions {
  version: string
  timestamp: number
}

export type VersionInstallRequest =
  | {
      type: 'instance'
      instancePath: string
      runtime: import('@xmcl/instance').PartialRuntimeVersions
      selectedVersion?: string
    }
  | { type: 'server'; runtime: import('@xmcl/instance').RuntimeVersions; path: string }
  | { type: 'repair'; version: string; side: 'client' | 'server' }
  | { type: 'reinstall'; version: string; side?: 'client' | 'server' }
  | { type: 'java'; target: JavaVersion; forceZulu?: boolean }
  | { type: 'optifine-mod'; options: InstallOptifineAsModOptions }

export interface VersionInstallService {
  install(request: Extract<VersionInstallRequest, { type: 'instance' }>): Promise<InstanceVersionInstallResult>
  installInstance(request: Extract<VersionInstallRequest, { type: 'instance' }>): Promise<InstanceVersionInstallResult>
  install(request: Extract<VersionInstallRequest, { type: 'server' }>): Promise<string>
  install(request: Extract<VersionInstallRequest, { type: 'java' }>): Promise<Java>
  install(request: Extract<VersionInstallRequest, { type: 'repair' | 'reinstall' | 'optifine-mod' }>): Promise<void>
  diagnose(options: DiagnoseOptions): Promise<InstallIssue | undefined>
}

export const VersionInstallServiceKey: ServiceKey<VersionInstallService> = 'VersionInstallService'
