import type { InstanceData, InstanceFile, ModpackInstallProfile, PartialRuntimeVersions, RuntimeVersions } from '@xmcl/instance'
import type { ResourceMetadata, ResourceState } from '@xmcl/resource'
import { Exception } from '../entities/exception'
import type { InstallMarketOptions } from '../entities/market'
import type { SharedState } from '../util/SharedState'
import type { CreateInstanceOption } from './InstanceService'
import type { ServiceKey } from './Service'
import type { Task, SubState } from '../task'
import type { WithProgress } from '@xmcl/installer'
import type { CreateModrinthProjectData, CreateModrinthVersionData, Project, UpdateModrinthProjectData } from '@xmcl/modrinth'

export interface ExportModpackTrackerEvents {
  'zip.progress': WithProgress<{ destination: string }>
}

export interface ExportModpackTask extends Task {
  type: 'exportModpack'
  instancePath: string
  name: string
  substate: SubState<ExportModpackTrackerEvents, 'zip.progress'>
}

export interface ExportFileDirective {
  path: string
  source?: string
  override?: boolean
  env?: {
    client?: 'required' | 'unsupported' | 'optional'
    server?: 'required' | 'unsupported' | 'optional'
  }
}
export interface ExportModpackOptions {
  name: string
  version: string
  author: string
  gameVersion: string
  files: ExportFileDirective[]
  instancePath: string
  destinationDirectory: string
  fileApi?: string
  emitCurseforge?: boolean
  emitMcbbs?: boolean
  emitModrinth?: boolean
  emitOffline?: boolean
  strictModeInModrinth?: boolean
  showInFolder?: boolean
}

export interface ExportModpackResult {
  curseforge?: string
  curseforgeServer?: string
  modrinth?: string
  offline?: string
}

export interface ModrinthLinkagePreviewEntry {
  path: string
  linked: boolean
  reason?: 'missing-file' | 'not-linked-to-modrinth' | 'no-downloadable-url'
}

export interface ModrinthLinkagePreview {
  total: number
  linked: number
  embedded: number
  embeddedFiles: ModrinthLinkagePreviewEntry[]
}

export interface ModrinthChangelogContext {
  hasPreviousVersion: boolean
  added: string[]
  removed: string[]
  updated: Array<{ from: string; to: string }>
}

export type ModrinthPackProfile = 'universal' | 'client' | 'server' | 'split'

export interface PublishModrinthOptions extends Omit<ExportModpackOptions, 'emitCurseforge' | 'emitModrinth' | 'emitOffline' | 'showInFolder'> {
  profile: ModrinthPackProfile
  project: { id: string } | { create: CreateModrinthProjectData; iconPath?: string }
  release: Omit<CreateModrinthVersionData, 'project_id'>
}

export interface PublishModrinthResult {
  projectId: string
  versionId: string
  artifacts: Array<{ profile: Exclude<ModrinthPackProfile, 'split'>; path: string }>
}

export interface SubmitModrinthVersionOptions {
  instancePath: string
  projectId: string
  versionId: string
}

export interface CreateAndBindModrinthProjectOptions {
  instancePath: string
  project: CreateModrinthProjectData
  requestedStatus?: 'approved' | 'unlisted' | 'private'
  iconPath?: string
}

export interface UpdateBoundModrinthProjectOptions {
  instancePath: string
  projectId: string
  project: UpdateModrinthProjectData
  iconPath?: string
}

export interface AddModrinthGalleryImageOptions {
  instancePath: string
  projectId: string
  imagePath: string
  featured: boolean
  title?: string
  description?: string
  ordering?: number
}

export type ImportModpackOptions = ImportModpackCreateInstanceOptions

export interface ImportModpackToInstanceOptions {
  path: string
  instancePath: string
  mountAfterSucceed?: boolean
}

export interface ImportModpackCreateInstanceOptions {
  path: string

  instanceConfig: Omit<CreateInstanceOption, 'path'>
  mountAfterSucceed?: boolean
}

export class ModpackState {
  modpackPath: string = ''
  config!: ModpackInstallProfile['instance']

  files: InstanceFile[] = []
  ready = false
  error = undefined as any

  modpackFiles(files: InstanceFile[]) {
    this.ready = true
    this.files = files
  }

  modpackError(error: Error) {
    this.ready = false
    this.error = error
  }
}

export interface ModpackService {
  installModapckFromMarket(options: InstallMarketOptions): Promise<string[]>
  exportModpack(options: ExportModpackOptions): Promise<ExportModpackResult>
  createAndBindModrinthProject(options: CreateAndBindModrinthProjectOptions): Promise<Project>
  bindModrinthProject(instancePath: string, projectId: string): Promise<Project>
  unbindModrinthProject(instancePath: string): Promise<void>
  updateBoundModrinthProject(options: UpdateBoundModrinthProjectOptions): Promise<Project>
  addModrinthGalleryImage(options: AddModrinthGalleryImageOptions): Promise<Project>
  updateModrinthGalleryImage(instancePath: string, projectId: string, imageUrl: string, data: { featured?: boolean; title?: string; description?: string; ordering?: number }): Promise<Project>
  deleteModrinthGalleryImage(instancePath: string, projectId: string, imageUrl: string): Promise<Project>
  publishModrinth(options: PublishModrinthOptions): Promise<PublishModrinthResult>
  submitModrinthVersion(options: SubmitModrinthVersionOptions): Promise<void>
  previewModrinthLinkage(instancePath: string, files: ExportFileDirective[], strictModeInModrinth?: boolean): Promise<ModrinthLinkagePreview>
  previewModrinthChangelogContext(instancePath: string, files: ExportFileDirective[]): Promise<ModrinthChangelogContext>
  openModpack(modpackPath: string): Promise<SharedState<ModpackState>>
  importModpack(modpackPath: string, iconUrl?: string, upstream?: InstanceData['upstream'], instancePath?: string): Promise<{
    instancePath: string
    version?: string
    runtime: PartialRuntimeVersions
  }>
  showModpacksFolder(): Promise<void>

  watchModpackFolder(): Promise<SharedState<ResourceState>>

  removeModpack(path: string): Promise<void>
}

export function waitModpackFiles(modpack: SharedState<ModpackState>) {
  return new Promise<InstanceFile[]>((resolve, reject) => {
    if (modpack.ready) {
      resolve(modpack.files)
    } else {
      let counter = 0
      const i = setInterval(() => {
        if (modpack.ready) {
          resolve(modpack.files)
          modpack.unsubscribe('modpackFiles', onFiles)
          clearInterval(i)
        }
        if (modpack.error) {
          reject(modpack.error)
          modpack.unsubscribe('modpackFiles', onFiles)
          clearInterval(i)
        }
        counter++
        if (counter > 90) {
          reject(new Error('Modpack is not ready'))
          modpack.unsubscribe('modpackFiles', onFiles)
          clearInterval(i)
        }
      }, 1000)
      function onFiles(files: InstanceFile[]) {
        resolve(files)
        modpack.unsubscribe('modpackFiles', onFiles)
        clearInterval(i)
      }
      modpack.subscribe('modpackFiles', onFiles)
    }
  })
}

export const ModpackServiceKey: ServiceKey<ModpackService> = 'ModpackService'

export interface ModpackDownloadableFile {
  destination: string
  downloads: string[]
  hashes: Record<string, string>
  metadata: ResourceMetadata
}

export type ModpackExceptions = {
  type: 'invalidModpack' | 'requireModpackAFile'
  path: string
} | {
  type: 'modpackInstallFailed'
  files: Array<ModpackDownloadableFile>
} | {
  type: 'modpackInstallPartial'
  files: Array<ModpackDownloadableFile>
  missingFiles: Array<{
    projectId: number
    fileId: number
  }>
}

export class ModpackException extends Exception<ModpackExceptions> { }
