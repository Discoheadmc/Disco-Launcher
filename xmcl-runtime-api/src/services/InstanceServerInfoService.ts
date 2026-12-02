import type { ServerInfo } from '@xmcl/game-data'
import { ServiceKey } from './Service'
import { SharedState } from '../util/SharedState'

export class ServerInfoWithStatus implements ServerInfo {
  readonly acceptTextures
  readonly icon
  readonly ip
  readonly name

  constructor(info: ServerInfo) {
    this.acceptTextures = info.acceptTextures
    this.icon = info.icon
    this.ip = info.ip
    this.name = info.name
  }
}

export function getServerInfoKey(path: string) {
  return 'instance-server-data://' + path
}

export class ServerInfoState {
  serverInfos: ServerInfoWithStatus[] = []
  instanceServerInfos(infos: ServerInfo[]): void {
    this.serverInfos = infos.map(m => new ServerInfoWithStatus(m))
  }
}

export function parseServerAddress(input: string): { host: string; port?: number } | undefined {
  const trimmed = (input ?? '').trim()
  if (!trimmed) return undefined
  const v6 = /^\[([^\]]+)\](?::(\d+))?$/.exec(trimmed)
  if (v6) {
    const port = v6[2] ? Number(v6[2]) : undefined
    return { host: v6[1], port: Number.isFinite(port!) ? port : undefined }
  }
  const idx = trimmed.lastIndexOf(':')
  if (idx >= 0 && /^\d+$/.test(trimmed.slice(idx + 1))) {
    return { host: trimmed.slice(0, idx), port: Number(trimmed.slice(idx + 1)) }
  }
  return { host: trimmed }
}

export function formatServerAddress(server: { host: string; port?: number }): string {
  if (!server.port || server.port === 25565) return server.host
  return `${server.host}:${server.port}`
}

export interface AddInstanceServerOptions {
  instancePath: string
  name?: string
  host: string
  port?: number
  icon?: string
  acceptTextures?: 0 | 1
}

export interface UpdateInstanceServerOptions {
  instancePath: string
  host: string
  port?: number
  name?: string
  update: Partial<{ host: string; port: number | undefined; name: string; icon: string; acceptTextures: 0 | 1 }>
}

export interface RemoveInstanceServerOptions {
  instancePath: string
  host: string
  port?: number
  name?: string
  index?: number
}

export interface InstanceServerInfoService {
  watch(instancePath: string): Promise<SharedState<ServerInfoState>>

  isLinked(instancePath: string): Promise<boolean>

  link(instancePath: string): Promise<void>

  unlink(instancePath: string): Promise<void>

  addServer(options: AddInstanceServerOptions): Promise<void>

  updateServer(options: UpdateInstanceServerOptions): Promise<void>

  removeServer(options: RemoveInstanceServerOptions): Promise<void>
}

export const InstanceServerInfoServiceKey: ServiceKey<InstanceServerInfoService> = 'InstanceServerInfoService'
