import { injection } from '@/util/inject'
import { getExpectedSize } from '@/util/size'
import { Resource } from '@xmcl/resource'
import { useDialog } from './dialog'
import { kDropHandler } from './dropHandler'
import { kInstance } from './instance'
import { AddInstanceDialogKey } from './instanceTemplates'

export interface DropItem {
  id: string
  enabled: boolean

  status: 'loading' | 'idle' | 'failed' | 'saved'
  icon: string
  title: string
  description: string
  type: string[]

  uris: string[]
  resource: Resource | undefined
}

export function useAppDropHandler() {
  const loading = ref(false)
  const active = ref(false)
  const items = ref([] as DropItem[])
  const { t } = useI18n()

  const { registerHandler, dragover } = injection(kDropHandler)
  const { path } = injection(kInstance)
  const { show } = useDialog(AddInstanceDialogKey)

  registerHandler({
    onEnter: () => {
      active.value = true
    },
    onDrop: async (dataTransfer) => {
      const promises = [] as Promise<any>[]
      if (dataTransfer.items.length > 0) {
        for (let i = 0; i < dataTransfer.items.length; ++i) {
          const item = dataTransfer.items[i]
          if (item.kind === 'string') {
            const content = await new Promise<string>((resolve) => item.getAsString(resolve))
            if (content.startsWith('authlib-injector:yggdrasil-server:')) {
              promises.push(onAuthServiceDropped(content))
            } else if (content.startsWith('https://github.com/') || content.startsWith('https://gitlab.com')) {
              promises.push(onGitURLDropped(content))
            }
          }
        }
      }

      if (dataTransfer.files.length > 0) {
        for (let i = 0; i < dataTransfer.files.length; i++) {
          const file = dataTransfer.files.item(i)!
          const filePath = windowController.getPathForFile(file)
          if (filePath && items.value.every(p => p.id !== filePath)) {
            promises.push(onFileDropped(file))
          }
        }
      }
      dragover.value = false

      await Promise.all(promises).catch(() => { })
      if (items.value.length === 0) {
        cancel()
      }
    },
    onLeave: () => {
      if (items.value.length === 0) cancel()
    },
  })

  const iconMap: Record<string, string> = {
    mods: 'xmcl:package',
    unclassified: 'question_mark',
    resourcepacks: 'xmcl:zip',
    shaderpacks: 'xmcl:zip',
    modpacks: 'xmcl:package',
    saves: 'xmcl:zip',
  }

  function getDescription(rsize: number | undefined, url: string) {
    if (!rsize) {
      return url
    }
    const size = getExpectedSize(rsize, 'B')
    return `${size} ${url}`
  }

  function getTypes(resource: Resource | undefined) {
    const types = [] as string[]
    if (!resource || !resource.metadata) {
      return [t('universalDrop.unknownResource')]
    }
    for (const [key, value] of Object.entries(resource.metadata)) {
      if (!value || Object.entries(value).length === 0) continue
      switch (key) {
        case 'forge':
          types.push('Forge Mod')
          break
        case 'fabric':
          types.push('Fabric Mod')
          break
        case 'resourcepack':
          types.push(t('resourcepack.name', 1))
          break
        case 'mcbbs-modpack':
          types.push(t('modpack.name', 1) + ' (MCBBS)')
          break
        case 'modpack':
          types.push(t('modpack.name', 1))
          break
        case 'save':
          types.push(t('save.name', 1))
          break
        case 'curseforge-modpack':
          types.push(t('modpack.name', 1) + ' (Curseforge)')
          break
        case 'modrinth-modpack':
          types.push(t('modrinth.projectType.modpack') + ' (Modrinth)')
          break
        case 'shaderpack':
          types.push(t('shaderPack.name'))
          break
      }
    }
    return types
  }

  function getIcon(resource: Resource | undefined) {
    if (resource?.metadata.forge) {
      return 'xmcl:forge'
    }
    if (resource?.metadata.fabric) {
      return 'xmcl:fabric'
    }
    return 'question_mark'
  }

  async function handleImport(item: DropItem, shouldHandleModpack: boolean) {


  }

  async function onImport(items: DropItem[]) {
    await Promise.all(items.map((item) => handleImport(item, items.length === 1)))
    cancel()
  }

  async function onFileDropped(file: File) {

  }

  async function onAuthServiceDropped(url: string) {
    const existed = items.value.find(v => v.id === url)
    if (!existed) {
      const object: DropItem = reactive({
        enabled: true,
        id: url,

        type: ['Yggdrasil'],
        icon: 'link',
        title: computed(() => t('userService.add')),
        description: url,
        status: 'idle' as const,

        uris: [url],
        resource: undefined,
      })
      items.value.push(object)
    }
  }

  async function onGitURLDropped(url: string) {





  }

  function remove(file: DropItem) {
    items.value = items.value.filter((p) => p.id !== file.id)
    if (items.value.length === 0) {
      cancel()
    }
  }

  function cancel() {
    dragover.value = false
    active.value = false
    items.value = []
  }

  return {
    active,
    previews: items,
    onImport,
    previewAuthService: onAuthServiceDropped,
    previewGitUrl: onGitURLDropped,
    remove,
    dragover,
    loading,
    cancel,
  }
}
