import type { InstanceFile, RemoteServerConnection, ServerDeploymentPolicy } from '@xmcl/instance'
import type { LaunchOptions } from './LaunchService'
import { ServiceKey } from './Service'
import { SharedState } from '../util/SharedState'

export type { RemoteServerConnection }

export interface RemoteServerCredentialsInput {
  password?: string
  passphrase?: string
}

export interface RemoteServerActionResult {
  ok: boolean
  message?: string
}

export type ServerDeploymentCategory = 'config' | 'mods' | 'world' | 'extra'

export interface ServerDeploymentFile extends InstanceFile {
  category: ServerDeploymentCategory
}

export interface ServerDeploymentPlan {
  policies: Record<ServerDeploymentCategory, ServerDeploymentPolicy>
  files: ServerDeploymentFile[]
}

export interface ServerDeploymentPreview {
  add: number
  update: number
  delete: number
  skip: number
  uploadBytes: number
}

export interface RemoteServerStatus {
  connected: boolean
  checkedAt: number
  error?: string
  serviceInstalled?: boolean
  serverInstalled?: boolean
  platform?: string
  javaAvailable?: boolean
  systemdAvailable?: boolean
  remotePathWritable?: boolean
  worldPresent?: boolean
  appliedRevision?: string
  serviceActive?: boolean
  pid?: number
  loadAverage?: [number, number, number]
  memoryTotalMB?: number
  memoryUsedMB?: number
  diskTotalMB?: number
  diskUsedMB?: number
}

export function getRemoteServerKey(instancePath: string) {
  return 'remote-server://' + instancePath
}

export function getRemoteServerLogKey(instancePath: string) {
  return 'remote-server-log://' + instancePath
}

export class RemoteServerStatusState {
  status: RemoteServerStatus = { connected: false, checkedAt: 0 }

  remoteServerStatus(status: RemoteServerStatus): void {
    this.status = status
  }
}

const MAX_LOG_LINES = 2000

export class RemoteServerLogState {
  lines: string[] = []

  remoteServerLogAppend(lines: string[]): void {
    this.lines = this.lines.concat(lines)
    if (this.lines.length > MAX_LOG_LINES) {
      this.lines = this.lines.slice(this.lines.length - MAX_LOG_LINES)
    }
  }

  remoteServerLogReset(): void {
    this.lines = []
  }
}

export interface RemoteServerService {
  hasCredentials(instancePath: string): Promise<boolean>
  setCredentials(instancePath: string, credentials: RemoteServerCredentialsInput): Promise<void>
  clearCredentials(instancePath: string): Promise<void>
  testConnection(instancePath: string): Promise<RemoteServerActionResult>
  uploadServer(instancePath: string, options: LaunchOptions, plan: ServerDeploymentPlan, credentials?: RemoteServerCredentialsInput): Promise<void>
  previewServerDeployment(instancePath: string, plan: ServerDeploymentPlan): Promise<ServerDeploymentPreview>
  setDeploymentRevision(instancePath: string, revision: string): Promise<void>
  getStatus(instancePath: string): Promise<RemoteServerStatus>
  watchStatus(instancePath: string): Promise<SharedState<RemoteServerStatusState>>
  refreshStatus(instancePath: string): Promise<void>
  installService(instancePath: string): Promise<RemoteServerActionResult>
  uninstallService(instancePath: string): Promise<RemoteServerActionResult>
  startService(instancePath: string): Promise<RemoteServerActionResult>
  stopService(instancePath: string): Promise<RemoteServerActionResult>
  restartService(instancePath: string): Promise<RemoteServerActionResult>
  readRemoteFile(instancePath: string, file: string): Promise<string>
  writeRemoteFile(instancePath: string, file: string, content: string): Promise<void>
  watchLog(instancePath: string): Promise<SharedState<RemoteServerLogState>>
  tailLog(instancePath: string, lines?: number): Promise<string>
}

export const RemoteServerServiceKey: ServiceKey<RemoteServerService> = 'RemoteServerService'
