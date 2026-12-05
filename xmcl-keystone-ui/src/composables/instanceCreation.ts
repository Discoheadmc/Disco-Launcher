import { useService } from '@/composables'
import { injection } from '@/util/inject'
import {
  generateBaseName,
  generateDistinctName,
  getEffectiveInstanceName,
} from '@/util/instanceName'
import {
  InstanceInstallServiceKey,
  InstanceOptionsServiceKey,
  InstanceResourcePacksServiceKey,
  InstanceSavesServiceKey,
  InstanceServerInfoServiceKey,
  InstanceServiceKey,
  InstanceShaderPacksServiceKey,
  VersionMetadataServiceKey,
} from '@xmcl/runtime-api'
import type { GameProfile } from '@xmcl/user'
import { useLocalStorage } from '@vueuse/core'
import { InjectionKey, Ref, reactive } from 'vue'
import { kLatestMinecraftVersion } from './version'
import { useNotifier } from './notifier'
import { CreateInstanceOptions, Instance, InstanceData, InstanceFile } from '@xmcl/instance'
import { withRendererAction } from '@/rendererAction'
import { getErrorMessage } from '@/util/error'

export type InstanceCreation = ReturnType<typeof useInstanceCreation>

export const kInstanceCreation: InjectionKey<InstanceCreation> = Symbol('CreateOption')

export interface InstanceCreationLinkPreferences {
  version: number
  saves: boolean
  resourcepacks: boolean
  shaderpacks: boolean
  options: boolean
  servers: boolean
}

const DEFAULT_LINK_PREFERENCES: InstanceCreationLinkPreferences = {
  version: 1,
  saves: false,
  resourcepacks: false,
  shaderpacks: false,
  options: false,
  servers: false,
}

export interface InstanceLinkOperations {
  linkSaves: (instancePath: string) => Promise<void>
  linkResourcePacks: (instancePath: string) => Promise<void>
  linkShaderPacks: (instancePath: string) => Promise<void>
  linkOptions: (instancePath: string) => Promise<void>
  linkServers: (instancePath: string) => Promise<void>
}

export async function applyInstanceLinkPreferences(
  instancePath: string,
  preferences: Pick<
    InstanceCreationLinkPreferences,
    'saves' | 'resourcepacks' | 'shaderpacks' | 'options' | 'servers'
  >,
  operations: InstanceLinkOperations,
): Promise<string[]> {
  const tasks: Array<{ folder: string; run: () => Promise<void> }> = []
  if (preferences.saves)
    tasks.push({ folder: 'saves', run: () => operations.linkSaves(instancePath) })
  if (preferences.resourcepacks)
    tasks.push({ folder: 'resourcepacks', run: () => operations.linkResourcePacks(instancePath) })
  if (preferences.shaderpacks)
    tasks.push({ folder: 'shaderpacks', run: () => operations.linkShaderPacks(instancePath) })
  if (preferences.options)
    tasks.push({ folder: 'options', run: () => operations.linkOptions(instancePath) })
  if (preferences.servers)
    tasks.push({ folder: 'servers', run: () => operations.linkServers(instancePath) })
  const failed: string[] = []
  for (const task of tasks) {
    try {
      await task.run()
    } catch (e) {
      console.error(e)
      failed.push(task.folder)
    }
  }
  return failed
}

export function useInstanceCreation(gameProfile: Ref<GameProfile>, instances: Ref<Instance[]>) {
  const { createInstance: create } = useService(InstanceServiceKey)
  const { installInstanceFiles, resumeInstanceInstall } = useService(InstanceInstallServiceKey)
  const { linkSharedSave } = useService(InstanceSavesServiceKey)
  const { linkShared: linkSharedResourcePacks } = useService(InstanceResourcePacksServiceKey)
  const { linkShared: linkSharedShaderPacks } = useService(InstanceShaderPacksServiceKey)
  const { linkGameOptions } = useService(InstanceOptionsServiceKey)
  const { link: linkServersList } = useService(InstanceServerInfoServiceKey)
  const { notify } = useNotifier()
  const { t } = useI18n()
  const { release } = injection(kLatestMinecraftVersion)
  const placeHolderName = computed(() => {
    if (data.edition === 'bedrock') {
      return generateDistinctName(
        'Bedrock',
        instances.value.map((i) => i.name),
      )
    }
    return generateDistinctName(
      generateBaseName(data.runtime),
      instances.value.map((i) => i.name),
    )
  })
  const getNewRuntime = () => ({
    minecraft: release.value || '',
    forge: '',
    fabricLoader: '',
    optifine: '',
    quiltLoader: '',
    neoForged: '',
    labyMod: '',
  })
  const data = reactive<InstanceData>({
    name: '',
    runtime: getNewRuntime(),
    version: '',
    edition: 'java',
    java: '',
    showLog: undefined,
    hideLauncher: undefined,
    vmOptions: [] as string[],
    mcOptions: [] as string[],
    maxMemory: undefined,
    minMemory: undefined,
    author: gameProfile.value.name,
    fileApi: '',
    description: '',
    resolution: undefined,
    url: '',
    icon: '',
    server: null,
    assignMemory: undefined,
    fastLaunch: undefined,
    wskinLoader: false,
  })

  watch(release, (v) => {
    if (v && data.runtime.minecraft === '') {
      data.runtime.minecraft = v
    }
  }, { immediate: true })

  const wskinLoaderAvailable = computed(() => !!data.runtime.fabricLoader && data.edition !== 'bedrock')
  watch(wskinLoaderAvailable, (available) => {
    if (!available) data.wskinLoader = false
  })
  const files: Ref<InstanceFile[]> = ref([])
  const filesResolved = ref(true)
  const loading = ref(false)
  const error = shallowRef<any>(null)
  let createdPath = ''
  let creating = false

  const linkPreferences = useLocalStorage<InstanceCreationLinkPreferences>(
    'addInstanceLinkPreferences',
    () => ({ ...DEFAULT_LINK_PREFERENCES }),
    { mergeDefaults: true, writeDefaults: false },
  )

  const isManual = ref(true)
  const canCreate = computed(() => isManual.value || filesResolved.value)

  function prepareImport() {
    createdPath = ''
    isManual.value = false
    error.value = null
    files.value = []
    filesResolved.value = false
  }

  async function update(template: CreateInstanceOptions, filesPromise: Promise<InstanceFile[]>) {
    prepareImport()
    data.wskinLoader = false
    data.name = template.name
    data.version = template.version ?? ''
    if (template.runtime) {
      data.runtime = { ...data.runtime, ...template.runtime }
    }
    data.edition = template.edition ?? 'java'
    data.java = template.java ?? ''
    data.showLog = template.showLog
    data.hideLauncher = template.hideLauncher
    data.vmOptions = [...(template.vmOptions ?? [])]
    data.mcOptions = [...(template.mcOptions ?? [])]
    data.maxMemory = template.maxMemory ?? 0
    data.minMemory = template.minMemory ?? 0
    data.author = template.author ?? ''
    data.description = template.description ?? ''
    data.url = template.url ?? ''
    data.icon = template.icon ?? ''
    data.server = template.server ? { ...template.server } : null
    data.upstream = template.upstream

    try {
      loading.value = true
      files.value = await filesPromise
      filesResolved.value = true
    } catch (e) {
      error.value = e
      throw e
    } finally {
      loading.value = false
    }
  }

  function reset() {
    createdPath = ''
    data.name = ''
    data.wskinLoader = false
    data.runtime = getNewRuntime()
    data.version = ''
    data.edition = 'java'
    data.java = ''
    data.showLog = false
    data.hideLauncher = true
    data.vmOptions = []
    data.mcOptions = []
    data.maxMemory = 0
    data.minMemory = 0
    data.author = gameProfile.value.name
    data.description = ''
    data.upstream = undefined
    data.resolution = undefined
    data.url = ''
    data.icon = ''
    data.server = null
    data.description = ''
    error.value = null
    files.value = []
    filesResolved.value = true
    loading.value = false
    isManual.value = true
  }
  return {
    data,
    files,
    loading,
    error,
    placeHolderName,
    linkPreferences,
    isManual,
    canCreate,
    wskinLoaderAvailable,
    prepareImport,
    update,
    async create(onCreated?: (newPath: string) => void) {
      if (creating) return
      creating = true
      return withRendererAction(
        'user_action.instance.create',
        async (action) => {
          try {
            loading.value = true
            if (!canCreate.value) {
              throw error.value ?? new Error('Instance files are not resolved')
            }
            error.value = null
            if (createdPath) {
              const retainedPath = createdPath
              onCreated?.(retainedPath)
              const errors = await action.run(() => resumeInstanceInstall(retainedPath))
              if (errors?.length) {
                throw new AggregateError(errors, 'Failed to resume instance installation')
              }
              reset()
              return retainedPath
            }
            const shouldApplyLinks = isManual.value && data.edition !== 'bedrock'
            const linkSnapshot: InstanceCreationLinkPreferences = { ...linkPreferences.value }
            const name = getEffectiveInstanceName(data.name, placeHolderName.value)
            if (!name) {
              error.value = new Error('Instance name is required')
              action.fail(error.value)
              return
            }
            data.name = name
            const pendingFiles = JSON.parse(JSON.stringify(files.value)) as InstanceFile[]
            const pendingUpstream = data.upstream
              ? JSON.parse(JSON.stringify(data.upstream))
              : undefined
            const payload = JSON.parse(
              JSON.stringify({
                ...data,
                resourcepacks: pendingFiles.some((f) => f.path.startsWith('resourcepacks')),
                shaderpacks: pendingFiles.some((f) => f.path.startsWith('shaderpacks')),
              }),
            ) as CreateInstanceOptions
            if (!payload.minMemory) payload.minMemory = undefined
            if (!payload.maxMemory) payload.maxMemory = undefined
            if (payload.vmOptions?.length === 0) payload.vmOptions = undefined
            if (payload.mcOptions?.length === 0) payload.mcOptions = undefined
            delete payload.hideLauncher
            delete payload.showLog
            const newPath = await action.run(() => create(payload))
            createdPath = newPath
            onCreated?.(newPath)
            if (pendingFiles.length > 0) {
              await action.run(() =>
                installInstanceFiles(
                  pendingUpstream
                    ? {
                        path: newPath,
                        files: pendingFiles,
                        upstream: pendingUpstream,
                      }
                    : {
                        path: newPath,
                        oldFiles: [],
                        files: pendingFiles,
                      },
                ),
              )
            }
            if (
              shouldApplyLinks &&
              (linkSnapshot.saves ||
                linkSnapshot.resourcepacks ||
                linkSnapshot.shaderpacks ||
                linkSnapshot.options ||
                linkSnapshot.servers)
            ) {
              const failed = await applyInstanceLinkPreferences(newPath, linkSnapshot, {
                linkSaves: (path) => action.run(() => linkSharedSave(path)),
                linkResourcePacks: (path) => action.run(() => linkSharedResourcePacks(path)),
                linkShaderPacks: (path) => action.run(() => linkSharedShaderPacks(path)),
                linkOptions: (path) => action.run(() => linkGameOptions(path)),
                linkServers: (path) => action.run(() => linkServersList(path)),
              })
              if (failed.length > 0) {
                action.fail(new Error(`Failed to link ${failed.length} shared instance folders`))
              }
              for (const folder of failed) {
                notify({ level: 'error', title: t('instances.linkFailed', { folder }) })
              }
            }
            reset()
            return newPath
          } catch (e) {
            action.fail(e)
            error.value = e
            notify({ level: 'error', title: t('installInstance.name'), body: getErrorMessage(e) })
            throw e
          } finally {
            loading.value = false
          }
        },
        {
          'instance.edition': data.edition,
        },
      ).finally(() => {
        creating = false
      })
    },
    reset,
  }
}
