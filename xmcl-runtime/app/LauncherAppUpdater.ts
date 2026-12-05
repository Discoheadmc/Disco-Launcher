import { Tracker } from '@xmcl/installer'
import { ReleaseInfo, DownloadUpdateTrackerEvents } from '@xmcl/runtime-api'
export interface DownloadUpdateOptions {
  tracker?: Tracker<DownloadUpdateTrackerEvents>
  abortSignal?: AbortSignal
}

export interface LauncherAppUpdater {
  checkUpdateTask(): Promise<ReleaseInfo>

  downloadUpdate(updateInfo: ReleaseInfo, options?: DownloadUpdateOptions): Promise<void>

  installUpdateAndQuit(updateInfo: ReleaseInfo): Promise<void>
}
