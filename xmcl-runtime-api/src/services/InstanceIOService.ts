import { Exception, InstanceNotFoundException } from '../entities/exception'
import { ServiceKey } from './Service'
import { LaunchOptions } from './LaunchService'
import type { CreateInstanceOptions, InstanceFile } from '@xmcl/instance'

export interface ExportInstanceOptions {
  src: string
  version: string
  destinationPath: string
  includeLibraries?: boolean
  includeAssets?: boolean
  includeVersionJar?: boolean
  files?: string[]
}

export interface ThirdPartyLauncherManifest {
  instances: {
    path: string
    options: CreateInstanceOptions
  }[]

  folder: {
    versions: string
    libraries: string
    assets: string
    jre?: string
  }
}

export interface CreateInstanceManifest {
  options: CreateInstanceOptions
  isIsolated: boolean
  path: string
}

export type InstanceType = 'mmc' | 'vanilla' | 'modrinth' | 'curseforge' | 'prism'


export type SSHCredentials = {
  password: string
} | {
  privateKey: string
  passphrase?: string
}

export interface ExportInstanceAsServerOptions {
  output: {
    type: 'folder'
    path: string
  } | {
    type: 'ssh'
    host: string
    port: number
    username: string
    path: string
    credentials: SSHCredentials
  }
  options: LaunchOptions
  files: InstanceFile[]
}


export interface InstanceIOService {
  getGameDefaultPath(type?: 'modrinth' | 'modrinth-instances' | 'curseforge' | 'vanilla'): Promise<string>
  parseLauncherData(path: string, type?: InstanceType): Promise<ThirdPartyLauncherManifest>
  importLauncherData(data: ThirdPartyLauncherManifest): Promise<void>
  parseInstanceFiles(path: string, type?: InstanceType): Promise<InstanceFile[]>
  exportInstanceAsServer(options: ExportInstanceAsServerOptions): Promise<void>
}

export type InstanceIOExceptions = InstanceNotFoundException | {
  type: 'instanceHasNoFileApi'
  instancePath: string
} | {
  type: 'instanceInvalidFileApi'
  instancePath: string
  url: string
} | {
  type: 'instanceSetManifestFailed'
  statusCode: number
  httpBody: any
} | {
  type: 'instanceNotFoundInApi'
  url: string
  statusCode?: number
}

export class InstanceIOException extends Exception<InstanceIOExceptions> {

}

export const InstanceIOServiceKey: ServiceKey<InstanceIOService> = 'InstanceIOService'
