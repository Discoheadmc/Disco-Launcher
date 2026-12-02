import { useEventBus, useLocalStorage } from '@vueuse/core'
import type { EditInstanceOptions, Instance, InstanceDataWithTime } from '@xmcl/instance'
import { InstanceServiceKey, InstanceState, AUTHORITY_DEV, AUTHORITY_MICROSOFT } from '@xmcl/runtime-api'
import { InjectionKey, inject } from 'vue'
import { useService } from './service'
import { useState } from './syncableState'
import { InstanceOrGroupData } from './instanceGroup'
import { kUserContext } from './user'

export const kInstances: InjectionKey<ReturnType<typeof useInstances>> = Symbol('Instances')

export function useInstances() {
  const { getSharedInstancesState, editInstance, deleteInstance, validateInstancePath } = useService(InstanceServiceKey)
  const { state, isValidating, error } = useState(getSharedInstancesState, class extends InstanceState {
    constructor() {
      super()
      this.all = markRaw({})
      this.instances = markRaw([])
    }

    override instanceRemove(path: string): void {
      delete this.all[path]
      this.instances = markRaw(this.instances.filter(i => i.path !== path))
    }

    override instanceAdd(instance: Instance) {
      if (!this.all[instance.path]) {
        const object = markRaw({
          ...instance,
        })
        this.all[instance.path] = object
        this.instances = markRaw([...this.instances, this.all[instance.path]])
      }
    }

    override instanceEdit(settings: Partial<InstanceDataWithTime> & { path: string }) {
      const inst = this.instances.find(i => i.path === (settings.path))
      if (!inst) return

      const next = markRaw({ ...inst })
      if ('showLog' in settings) next.showLog = settings.showLog
      if ('hideLauncher' in settings) next.hideLauncher = settings.hideLauncher
      if ('fastLaunch' in settings) next.fastLaunch = settings.fastLaunch
      if ('maxMemory' in settings) next.maxMemory = settings.maxMemory
      if ('minMemory' in settings) next.minMemory = settings.minMemory
      if ('assignMemory' in settings) next.assignMemory = settings.assignMemory
      if ('vmOptions' in settings) next.vmOptions = settings.vmOptions
      if ('mcOptions' in settings) next.mcOptions = settings.mcOptions
      if ('preExecuteCommand' in settings) next.preExecuteCommand = settings.preExecuteCommand

      this.all[next.path] = next
      const idx = this.instances.indexOf(inst)
      if (idx !== -1) {
        const arr = this.instances.slice()
        arr[idx] = next
        this.instances = markRaw(arr)
      }
      super.instanceEdit(settings)
    }
  })
  const userContext = inject(kUserContext)
  const userProfile = userContext?.userProfile

  const instances = computed(() => {
    const list = state.value?.instances ?? []
    const isOffline = userProfile?.value?.authority && userProfile?.value?.authority !== AUTHORITY_MICROSOFT
    if (isOffline) {
      return list.filter(i => i.edition !== 'bedrock')
    }
    return list
  })

  const allInstances = computed(() => state.value?.instances ?? [])

  const order = ref<string[]>([])
  const displayInstances = computed(() => {
    const list = instances.value
    if (order.value.length === 0) return list
    const rank = new Map(order.value.map((path, index) => [path, index]))
    return [...list].sort((a, b) => {
      const ra = rank.get(a.path)
      const rb = rank.get(b.path)
      if (ra === undefined && rb === undefined) return 0
      if (ra === undefined) return 1
      if (rb === undefined) return -1
      return ra - rb
    })
  })
  function reorderInstance(from: number, to: number) {
    const paths = displayInstances.value.map(i => i.path)
    if (from < 0 || to < 0 || from >= paths.length || to >= paths.length) return
    const [moved] = paths.splice(from, 1)
    paths.splice(to, 0, moved)
    order.value = paths
  }

  const _path = useLocalStorage('selectedInstancePath', '' as string)
  const path = ref('')
  const initialized = ref(false)

  const migrationBus = useEventBus<{ oldRoot: string; newRoot: string }>('migration')

  migrationBus.once((e) => {
    _path.value = _path.value.replace(e.oldRoot, e.newRoot)
  })

  async function edit(options: EditInstanceOptions & { instancePath: string }) {
    await editInstance({
      ...options,
      env: {
        ...(options.env ? JSON.parse(JSON.stringify(options.env)) : undefined),
      },
      resolution: options.resolution ? JSON.parse(JSON.stringify(options.resolution)) : options.resolution,
    })
  }
  async function remove(instancePath: string, deleteData = true) {
    const index = instances.value.findIndex(i => i.path === instancePath)
    const lastSelected = path.value
    await deleteInstance(instancePath, deleteData)
    if (instancePath === lastSelected) {
      path.value = instances.value[Math.max(index - 1, 0)]?.path ?? ''
    }
    return allInstances.value.length === 0
  }
  watch(state, async (newVal, oldVal) => {
    if (!newVal) return
    if (!oldVal) {
      const lastSelectedPath = _path.value

      const selectDefault = async () => {
        const defaultPath = instances.value[0]?.path ?? ''
        _path.value = defaultPath
      }

      if (lastSelectedPath) {
        if (!instances.value.some(i => i.path === lastSelectedPath)) {
          await selectDefault()
        } else {
          const badInstance = await validateInstancePath(lastSelectedPath)
          if (badInstance) {
            await selectDefault()
          }
        }
      } else {
        await selectDefault()
      }

      path.value = _path.value
      initialized.value = true
    }
  })
  watch(path, (newPath) => {
    if (newPath !== _path.value) {
      _path.value = newPath
    }
    if (!newPath) return
    editInstance({
      instancePath: newPath,
      lastAccessDate: Date.now(),
    })
  })

  watch(instances, (newInstances) => {
    if (initialized.value && ready.value && !newInstances.some(i => i.path === path.value)) {
      if (newInstances.length > 0) {
        path.value = newInstances[0].path
      } else {
        path.value = ''
      }
    }
  })

  const ready = computed(() => state.value !== undefined)
  const groups = computed(() => {
    const rawGroups = state.value?.groups ?? []
    const isOffline = userProfile?.value?.authority && userProfile?.value?.authority !== AUTHORITY_MICROSOFT
    if (isOffline && state.value) {
      const all = state.value.all
      return rawGroups.map(item => {
        if (typeof item === 'string') {
          const inst = all[item]
          if (inst && inst.edition === 'bedrock') {
            return null
          }
          return item
        } else {
          const filtered = item.instances.filter(instPath => {
            const inst = all[instPath]
            return !(inst && inst.edition === 'bedrock')
          })
          if (filtered.length === 0) return null
          return { ...item, instances: filtered }
        }
      }).filter((v): v is InstanceOrGroupData => v !== null)
    }
    return rawGroups
  })
  const groupsSet = (groups: InstanceOrGroupData[]) => {
    state.value?.instanceGroupsSet(groups)
  }
  return {
    selectedInstance: path,
    groups,
    groupsSet,
    ready,
    instances,
    displayInstances,
    reorderInstance,
    allInstances,
    isValidating,
    error,
    edit,
    remove,
  }
}
