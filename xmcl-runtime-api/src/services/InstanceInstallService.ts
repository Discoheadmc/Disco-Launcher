import type { InstanceFile, InstanceInstallManifest, InstanceUpstream } from '@xmcl/instance'
import type { WithDownload, WithProgress } from '@xmcl/installer'
import type { SharedState } from '../util/SharedState'
import type { Task, SubState } from '../task'
import type { ServiceKey } from './Service'

export interface InstallInstanceTrackerEvents {
  'install-instance.resolve': {}
  'install-instance.download': WithDownload<{ count: number }>
  'install-instance.unzip': WithProgress<{ count: number }>
  'install-instance.link': WithProgress<{ count: number }>
}

export interface InstallInstanceTask extends Task {
  type: 'installInstance'
  instancePath: string
  taskId?: string
  substate:
    | SubState<InstallInstanceTrackerEvents, 'install-instance.resolve'>
    | SubState<InstallInstanceTrackerEvents, 'install-instance.download'>
    | SubState<InstallInstanceTrackerEvents, 'install-instance.unzip'>
    | SubState<InstallInstanceTrackerEvents, 'install-instance.link'>
}

export type InstanceFileUpdate = {
  file: InstanceFile
  operation: 'add' | 'remove' | 'keep'
} | {
  file: InstanceFile
  operation: 'backup-add' | 'backup-remove'
}


export type InstallInstanceOptions = {
  path: string
  upstream: InstanceUpstream
  files: Array<InstanceFile>
  id?: string
} | {
  path: string
  oldFiles: InstanceFile[]
  files: InstanceFile[]
  id?: string
}

export class InstanceInstallStatus {
  instance = ''

  pendingFileCount: number = 0
  unresolvedFiles: InstanceFile[] = []

  pendingFileCountSet(count: number) {
    this.pendingFileCount = count
  }

  unresolvedFilesSet(files: InstanceFile[]) {
    this.unresolvedFiles = files
  }
}

export type InstallFileError = {
  name: 'ChecksumNotMatchError'
  file: InstanceFile
  expect: string
  actual: string
} | {
  name: 'UnpackZipFileNotFoundError'
  file: string
}

export interface InstanceInstallService {
  stageInstanceFiles(options: Extract<InstallInstanceOptions, { oldFiles: InstanceFile[] }>): Promise<InstanceInstallManifest>
  setInstanceInstallManifest(options: Extract<InstallInstanceOptions, { oldFiles: InstanceFile[] }>): Promise<InstanceInstallManifest | undefined>
  getInstanceInstallManifest(path: string): Promise<InstanceInstallManifest | undefined>
  applyInstanceInstallManifest(path: string, id?: string): Promise<void>
  discardInstanceInstallManifest(path: string): Promise<void>
  installInstanceFiles(options: InstallInstanceOptions): Promise<void>
  previewInstanceFiles(options: InstallInstanceOptions): Promise<InstanceFileUpdate[]>
  resumeInstanceInstall(path: string, overrides?: InstanceFile[]): Promise<InstallFileError[] | void>
  watchInstanceInstall(path: string): Promise<SharedState<InstanceInstallStatus>>
  dismissUnresolvedFiles(path: string, files?: string[]): Promise<void>
}

export const InstanceInstallServiceKey: ServiceKey<InstanceInstallService> = 'InstanceInstallService'
