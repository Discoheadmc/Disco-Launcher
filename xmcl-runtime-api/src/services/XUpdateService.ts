import { InstanceFile } from '@xmcl/instance'
import { InstanceManifest } from '../entities/instanceManifest.schema'
import { ServiceKey } from './Service'

export interface InstanceUpdate {
  updates: Array<{
    operation: 'update' | 'add'
    file: InstanceFile
  }>
  manifest: InstanceManifest
}

export interface SetInstanceManifestOptions {
  path: string
  manifest: InstanceManifest
  headers?: Record<string, string>
  includeFileWithDownloads?: boolean
  forceJsonFormat?: boolean
}

export interface XUpdateService {
  fetchInstanceUpdate(path: string): Promise<InstanceUpdate | undefined>
  uploadInstanceManifest(options: SetInstanceManifestOptions): Promise<void>
}

export const XUpdateServiceKey: ServiceKey<XUpdateService> = 'XUpdateService'
