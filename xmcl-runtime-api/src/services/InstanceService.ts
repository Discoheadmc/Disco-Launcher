import {
  InstanceDataWithTime,
  applyInstanceChanges,
  type CreateInstanceOptions,
  type EditInstanceOptions,
  type Instance,
} from '@xmcl/instance'
import {
  type InstanceModpackMetadataSchema,
  type InstanceGroupDataOrString,
  InstanceGroupDataOrStringArray,
} from '../entities/instance.schema'
import type { Task } from '../task'
import type { SharedState } from '../util/SharedState'
import type { InvalidDirectoryErrorCode } from './BaseService'
import type { ServiceKey } from './Service'

export interface DuplicateInstanceTask extends Task {
  type: 'duplicateInstance'
  from: string
  to: string
}

export type CreateInstanceOption = CreateInstanceOptions

export /* @__PURE__ */ class /* @__PURE__ */ InstanceState {
  all = {} as { [path: string]: Instance }
  instances: Instance[] = []
  groups: InstanceGroupDataOrString[] = []

  instanceGroupsSet(groups: InstanceGroupDataOrString[]) {
    this.groups = InstanceGroupDataOrStringArray.parse(groups)
  }

  instanceAdd(instance: Instance) {
    if (!this.all[instance.path]) {
      const object = {
        ...instance,
      }
      this.all[instance.path] = object
      this.instances.push(this.all[instance.path])
    }
  }

  instanceRemove(path: string) {
    delete this.all[path]
    this.instances = this.instances.filter((i) => i.path !== path)
  }

  instanceMove({ from, to }: { from: string; to: string }) {
    const inst = this.instances.find((i) => i.path === from)
    if (inst) {
      inst.path = to
      delete this.all[from]
      this.all[to] = inst
    }
  }

  instanceEdit(settings: Partial<InstanceDataWithTime> & { path: string }) {
    const inst = this.instances.find((i) => i.path === settings.path)

    if (!inst) {
      return
    }

    applyInstanceChanges(inst, settings)
  }
}

export interface InstanceService {
  getSharedInstancesState(): Promise<SharedState<InstanceState>>
  createInstance(option: CreateInstanceOption): Promise<string>
  deleteInstance(path?: string, deleteData?: boolean): Promise<void>
  duplicateInstance(path: string): Promise<string>
  editInstance(options: EditInstanceOptions & { instancePath: string }): Promise<void>
  acquireInstanceById(id: string): Promise<string>

  validateInstancePath(path: string): Promise<InvalidDirectoryErrorCode>

  getInstanceModpackMetadata(path: string): Promise<InstanceModpackMetadataSchema | undefined>

  setInstanceModpackMetadata(
    path: string,
    metadata: InstanceModpackMetadataSchema | undefined,
  ): Promise<void>
}

export const InstanceServiceKey: ServiceKey<InstanceService> = 'InstanceService'
