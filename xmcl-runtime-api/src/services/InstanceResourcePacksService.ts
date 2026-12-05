import { InstanceResourcesService } from './InstanceResourcesService'
import { ServiceKey } from './Service'

export interface InstanceResourcePacksService extends InstanceResourcesService {
  isLinked(instancePath: string): Promise<boolean>
  linkShared(instancePath: string): Promise<void>
  unlinkShared(instancePath: string): Promise<void>
}

export const InstanceResourcePacksServiceKey: ServiceKey<InstanceResourcePacksService> = 'InstanceResourcePacksService'
