import { InstanceResourcesService } from './InstanceResourcesService'
import { ServiceKey } from './Service'

export interface InstanceShaderPacksService extends InstanceResourcesService {
  isLinked(instancePath: string): Promise<boolean>
  linkShared(instancePath: string): Promise<void>
  unlinkShared(instancePath: string): Promise<void>
}

export const InstanceShaderPacksServiceKey: ServiceKey<InstanceShaderPacksService> = 'InstanceShaderPacksService'
