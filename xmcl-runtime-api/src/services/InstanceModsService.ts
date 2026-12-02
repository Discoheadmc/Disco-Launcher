import type { Resource } from '@xmcl/resource'
import { InstanceResourcesService, UpdateInstanceResourcesOptions } from './InstanceResourcesService'
import { ServiceKey } from './Service'

export function getInstanceModStateKey(path: string) {
  return `instance-mods://${path}`
}

export interface InstanceModsService extends InstanceResourcesService {
  enable(options: UpdateInstanceResourcesOptions): Promise<void>
  disable(options: UpdateInstanceResourcesOptions): Promise<void>
  installToServerInstance(options: UpdateInstanceResourcesOptions): Promise<void>

  getServerInstanceMods(path: string): Promise<Array<{ fileName: string; ino: number }>>
  searchInstalled(keyword: string): Promise<Resource[]>
}

export const InstanceModsServiceKey: ServiceKey<InstanceModsService> = 'InstanceModsService'
