import type { ResolvedVersion, ResolvedServerVersion } from '@xmcl/core'
import { ServiceKey } from './Service'
import { SharedState } from '../util/SharedState'
import { LocalVersions } from '../entities/version'
import { Task } from '../task'

export interface MigrateMinecraftTask extends Task {
  type: 'migrateMinecraft'
  from: string
}

export interface VersionService {
  getLocalVersions(): Promise<SharedState<LocalVersions>>
  migrateMinecraftFile(): Promise<void>
  resolveLocalVersion(versionFolder: string): Promise<ResolvedVersion>
  refreshVersion(versionFolder: string): Promise<void>
  refreshServerVersion(versionFolder: string): Promise<void>
  refreshVersions(force?: boolean): Promise<void>

  resolveServerVersion(id: string): Promise<ResolvedServerVersion>
  deleteVersion(version: string): Promise<void>
  showVersionsDirectory(): Promise<boolean>
  showVersionDirectory(version: string): Promise<boolean>
}

export const VersionServiceKey: ServiceKey<VersionService> = 'VersionService'
