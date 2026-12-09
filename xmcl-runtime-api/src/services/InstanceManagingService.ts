import { SharedState } from '../util/SharedState'
import { ServiceKey } from './Service'

export interface ImportHMCLModpackOptions {
  path: string
}

export interface CreateManagedInstanceOptions {
  type: Omit<InstanceManagerType, InstanceManagerType.None>
  data: object
}

export enum InstanceManagerType {
  None,
  Mcbbs,
  HMCL,
  ForgeServer,
}

export class InstanceManagingState {
  type: InstanceManagerType = InstanceManagerType.None

  data: object | undefined = undefined

  get HMCLModpackMetadata() {
    if (this.type !== InstanceManagerType.HMCL) {
      return undefined
    }
  }

  get mcbbsModpackMetadata() {
    if (this.type !== InstanceManagerType.Mcbbs) {
      return undefined
    }
  }

  get forgeServerMetadata() {
    if (this.type !== InstanceManagerType.ForgeServer) {
      return undefined
    }
  }
}

export interface InstanceManagingService {
  getState(): Promise<SharedState<InstanceManagingState>>
  createManagedInstance(options: CreateManagedInstanceOptions): Promise<string>
  refresh(): Promise<void>
  update(): Promise<void>
}

export const InstanceManagingServiceKey: ServiceKey<InstanceManagingService> = 'InstanceManagingService'
