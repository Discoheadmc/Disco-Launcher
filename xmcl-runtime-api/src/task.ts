import { WithDownload } from '@xmcl/installer'
import { GenericEventEmitter } from './events'
import {
  InstallAssetsTask,
  InstallFabricTask,
  InstallForgeTask,
  InstallJavaTask,
  InstallLabyModTask,
  InstallLibrariesTask,
  InstallMinecraftTask,
  InstallNeoForgeTask,
  InstallOptifineTask,
  InstallProfileTask,
  InstallQuiltTask,
  ReinstallTask,
} from './services/InstallService'
import { InstallInstanceTask } from './services/InstanceInstallService'
import { MigrateMinecraftTask } from './services/VersionService'
import { ExportModpackTask } from './services/ModpackService'
import { InstallAuthlibInjectorTask } from './services/AuthlibInjectorService'
import { DownloadModMetadataDbTask } from './services/ModMetadataService'
import { DuplicateInstanceTask } from './services/InstanceService'
import { InstallModrinthFileTask, InstallCurseforgeFileTask } from './services/MarketService'
import { InstallBedrockTask, InstallBedrockVersionTask } from './services/BedrockService'

export enum TaskState {
  Running,
  Cancelled,
  Succeed,
  Failed,
}

export type SubState<T, K extends keyof T> = Omit<T[K], 'download' | 'progress'> & { type: K }

export interface SubStateLike {}

export interface DownloadProgress {
  url: string
  total: number
  acceptRanges: boolean
  progress: number
  speed: number
}

export interface CommonProgress {
  total: number
  progress: number
}

export interface Task {
  id: string
  type: string
  key: string
  substate: unknown
  state: TaskState
  error?: object
  progress?: DownloadProgress | CommonProgress
}

export interface DownloadUpdateTrackerEvents {
  'download-update.asar': WithDownload<{}>
  'download-update.full': WithDownload<{}>
  'download-update.appx': {}
  'download-update.manual': {}
}

export interface DownloadUpdateTask extends Task {
  type: 'downloaUpdate'
  operation: 'autoupdater' | 'asar' | 'appx' | 'manual' | 'deskgap'
  version: string
  substate:
    | SubState<DownloadUpdateTrackerEvents, 'download-update.asar'>
    | SubState<DownloadUpdateTrackerEvents, 'download-update.full'>
    | SubState<DownloadUpdateTrackerEvents, 'download-update.appx'>
    | SubState<DownloadUpdateTrackerEvents, 'download-update.manual'>
}

export type Tasks =
  | InstallForgeTask
  | InstallAssetsTask
  | InstallLibrariesTask
  | InstallMinecraftTask
  | InstallNeoForgeTask
  | InstallFabricTask
  | InstallQuiltTask
  | InstallOptifineTask
  | InstallLabyModTask
  | ReinstallTask
  | InstallProfileTask
  | InstallJavaTask
  | DownloadUpdateTask
  | MigrateMinecraftTask
  | InstallInstanceTask
  | ExportModpackTask
  | InstallAuthlibInjectorTask
  | DownloadModMetadataDbTask
  | DuplicateInstanceTask
  | InstallModrinthFileTask
  | InstallCurseforgeFileTask
  | InstallBedrockTask
  | InstallBedrockVersionTask

export function isTask<T extends Tasks>(key: T['type'], task: Tasks): task is T {
  return task.type === key
}

interface TaskChannelEventMap {
  'task-activated': boolean
}

export interface TaskMonitor extends GenericEventEmitter<TaskChannelEventMap> {
  poll(): Promise<Tasks[]>

  check(): Promise<boolean>
  cancel(taskId: string): Promise<void>
  clear(): void
}
