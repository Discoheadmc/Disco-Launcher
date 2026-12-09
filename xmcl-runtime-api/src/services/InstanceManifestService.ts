import type { InstanceFile, InstanceManifest } from '@xmcl/instance'
import { ServiceKey } from './Service'

export interface GetManifestOptions {
  path: string
  hashes?: string[]
}

export interface InstanceManifestService {
  getInstanceManifest(options: GetManifestOptions): Promise<InstanceManifest>

  getInstanceServerManifest(options: GetManifestOptions): Promise<Array<InstanceFile>>
}

export const InstanceManifestServiceKey: ServiceKey<InstanceManifestService> = 'InstanceManifestService'
