import { AutoDetectedJava, JavaCompatibleState, JavaRecord, JavaServiceKey, getAutoOrManuallJava, getAutoSelectedJava } from '@xmcl/runtime-api'
import { InjectionKey, Ref } from 'vue'
import { InstanceResolveVersion } from './instanceVersion'
import { useRefreshable } from './refreshable'
import { useService } from './service'
import { Instance } from '@xmcl/instance'
import { useInstanceLoading } from './instanceLoading'

export { JavaCompatibleState }

export const kInstanceJava: InjectionKey<ReturnType<typeof useInstanceJava>> = Symbol('InstanceJava')

export interface InstanceJavaStatus extends AutoDetectedJava {
  instance: string
  javaPath: string | undefined
  compatible?: JavaCompatibleState
  preferredJava?: JavaRecord
}

export function useInstanceJava(instance: Ref<Instance>, version: Ref<InstanceResolveVersion | undefined>, all: Ref<JavaRecord[]>, globalJava?: Ref<string | undefined>) {
  const { resolveJava } = useService(JavaServiceKey)

  const data: Ref<InstanceJavaStatus | undefined> = shallowRef(undefined)
  let latestToken = 0
  const instancePath = computed(() => instance.value.path)
  const { begin: beginLoading, isLoading: isValidating } = useInstanceLoading(instancePath)
  const { refresh: mutate, error } = useRefreshable(async () => {
    const myToken = ++latestToken
    const _version = version.value
    const inst = instance.value
    const path = inst.path
    if (!path) {
      data.value = undefined
      return
    }
    const endLoading = beginLoading(path)
    try {
      if (_version && _version.instance !== path) {
        return
      }
      const result = await getInstanceJavaStatus(_version, inst)
      if (myToken !== latestToken) {
        return
      }
      data.value = result
    } finally {
      endLoading()
    }
  })

  function getComputedJava(instance: Instance, version: InstanceResolveVersion | undefined) {
    return getAutoSelectedJava(
      all.value,
      instance.runtime.minecraft,
      instance.runtime.forge,
      version,
      globalJava?.value || undefined,
    )
  }

  async function getInstanceJavaStatus(version: InstanceResolveVersion | undefined, inst: Instance) {
    const javaPath = inst.java
    const instPath = inst.path
    const detected = getComputedJava(inst, version)
    const result = await getAutoOrManuallJava(detected, resolveJava, javaPath)
    const status: InstanceJavaStatus = {
      instance: instPath,
      javaPath,
      ...result.auto,
      java: result.java || result.auto.java,
      compatible: result.quality,
      preferredJava: result.auto.java,
    }
    return status
  }

  const java = computed(() => data.value?.java)

  watch([
    all,
    version,
    computed(() => instance.value.java),
    computed(() => instance.value.runtime.minecraft),
    computed(() => instance.value.runtime.forge),
    ...(globalJava ? [globalJava] : []),
  ], () => {
    mutate()
  })

  return {
    java,
    status: data,
    isValidating,
    getInstanceJavaStatus,
    getComputedJava,
    error,
  }
}
