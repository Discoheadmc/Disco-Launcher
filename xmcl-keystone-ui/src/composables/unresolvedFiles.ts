import { clientCurseforgeV1, clientModrinthV2 } from '@/util/clients'
import { getCurseforgeModLoaderTypeFromRuntime } from '@/util/curseforge'
import { injection } from '@/util/inject'
import { getModrinthModLoaders } from '@/util/modrinth'
import { HashAlgo } from '@xmcl/curseforge'
import { InstanceFile, RuntimeVersions } from '@xmcl/instance'
import { InstanceInstallServiceKey } from '@xmcl/runtime-api'
import { kInstance } from './instance'
import { kInstanceFiles } from './instanceFiles'
import { kInstanceModsContext } from './instanceMods'
import { kModDependenciesCheck } from './modDependenciesCheck'
import { useRefreshable } from './refreshable'
import { useService } from './service'

export type UnresolvedMatchSource = 'modrinth-hash' | 'modrinth-name' | 'curseforge-name' | 'dependency'

export interface UnresolvedFileEntry {
  file: InstanceFile
  fileName: string
  resolved?: InstanceFile
  matchedBy?: UnresolvedMatchSource
  matchName?: string
  ignore: boolean
}

function getFileName(path: string) {
  const i = path.lastIndexOf('/')
  return i === -1 ? path : path.slice(i + 1)
}

function stripExtension(fileName: string) {
  return fileName.replace(/\.(jar|zip|litemod)$/i, '')
}

const LOADER_TOKENS = new Set([
  'fabric',
  'forge',
  'quilt',
  'neoforge',
  'neoforged',
  'fabricmod',
  'forgemod',
])

function isMetadataToken(token: string): boolean {
  if (LOADER_TOKENS.has(token.toLowerCase())) return true
  if (/^v?\d+(\.\d+)+/.test(token)) return true
  if (/^\d+$/.test(token)) return true
  if (/^mc\d/i.test(token)) return true
  return false
}

function splitCamelCase(token: string): string {
  return token.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
}

function getSearchQuery(fileName: string): string {
  const base = stripExtension(fileName)
  const tokens = base.split(/[-_+\s]+/).filter(Boolean)
  const kept: string[] = []
  for (const token of tokens) {
    if (isMetadataToken(token)) break
    kept.push(token)
  }
  const chosen = kept.length > 0 ? kept : tokens.slice(0, 1)
  return chosen.map(splitCamelCase).join(' ').trim()
}

function withSource(
  original: InstanceFile,
  source: {
    modrinth?: InstanceFile['modrinth']
    curseforge?: InstanceFile['curseforge']
    downloads?: string[]
    size?: number
    hashes?: InstanceFile['hashes']
  },
): InstanceFile {
  return {
    path: original.path,
    hashes: source.hashes ?? original.hashes,
    size: source.size ?? original.size,
    modrinth: source.modrinth,
    curseforge: source.curseforge,
    downloads: source.downloads,
  }
}

export function useUnresolvedFiles() {
  const { path, runtime } = injection(kInstance)
  const { unresolvedFiles } = injection(kInstanceFiles)
  const { mods } = injection(kInstanceModsContext)
  const dependenciesCheck = injection(kModDependenciesCheck)
  const { installInstanceFiles, dismissUnresolvedFiles } = useService(InstanceInstallServiceKey)

  const entries = ref([] as UnresolvedFileEntry[])

  watch(unresolvedFiles, (files) => {
    const previous = new Map(entries.value.map((e) => [e.file.path, e]))
    entries.value = (files ?? []).map((file) => {
      const prev = previous.get(file.path)
      return {
        file,
        fileName: getFileName(file.path),
        resolved: prev?.resolved,
        matchedBy: prev?.matchedBy,
        matchName: prev?.matchName,
        ignore: prev?.ignore ?? false,
      }
    })
  }, { immediate: true })

  async function matchByModrinthHash(targets: UnresolvedFileEntry[]) {
    const hashed = targets.filter((e) => !!e.file.hashes.sha1)
    if (hashed.length === 0) return
    const versions = await clientModrinthV2.getProjectVersionsByHash(
      hashed.map((e) => e.file.hashes.sha1),
      'sha1',
    ).catch(() => ({} as Record<string, any>))
    for (const entry of hashed) {
      const version = versions[entry.file.hashes.sha1]
      if (version) {
        entry.resolved = withSource(entry.file, {
          modrinth: { projectId: version.project_id, versionId: version.id },
        })
        entry.matchedBy = 'modrinth-hash'
        entry.matchName = version.name
      }
    }
  }

  async function matchByModrinthName(entry: UnresolvedFileEntry, runtimes: RuntimeVersions) {
    const query = getSearchQuery(entry.fileName)
    if (!query) return false
    const result = await clientModrinthV2.searchProjects({
      query,
      limit: 5,
    }).catch(() => undefined)
    const hits = result?.hits ?? []
    if (hits.length === 0) return false

    const loaders = getModrinthModLoaders(runtimes, false)
    const sha1 = entry.file.hashes.sha1
    const wantedName = entry.fileName.toLowerCase()

    for (const hit of hits.slice(0, 5)) {
      const versions = await clientModrinthV2.getProjectVersions(hit.slug, {
        loaders: loaders.length > 0 ? loaders : undefined,
      }).catch(() => [])
      for (const v of versions) {
        const file = v.files.find(
          (f) => (sha1 && f.hashes.sha1 === sha1) || f.filename.toLowerCase() === wantedName,
        )
        if (file) {
          entry.resolved = withSource(entry.file, {
            modrinth: { projectId: v.project_id, versionId: v.id },
            hashes: file.hashes,
            size: file.size,
          })
          entry.matchedBy = 'modrinth-name'
          entry.matchName = hit.title
          return true
        }
      }
    }
    return false
  }

  async function matchByCurseforgeName(entry: UnresolvedFileEntry, runtimes: RuntimeVersions) {
    const query = getSearchQuery(entry.fileName)
    if (!query) return false
    const modLoaderType = getCurseforgeModLoaderTypeFromRuntime(runtimes)
    const search = await clientCurseforgeV1.searchMods({
      searchFilter: query,
      gameVersion: runtimes.minecraft,
      modLoaderType,
      pageSize: 10,
    }).catch(() => undefined)
    const candidates = search?.data ?? []
    if (candidates.length === 0) return false

    const sha1 = entry.file.hashes.sha1
    const wantedName = entry.fileName.toLowerCase()

    for (const mod of candidates.slice(0, 5)) {
      const { data: files } = await clientCurseforgeV1.getModFiles({
        modId: mod.id,
        modLoaderType,
        pageSize: 50,
      }).catch(() => ({ data: [] as Awaited<ReturnType<typeof clientCurseforgeV1.getFiles>> }))

      const matched = files.find((f) =>
        (sha1 && f.hashes.some((h) => h.algo === HashAlgo.Sha1 && h.value === sha1)) ||
        f.fileName.toLowerCase() === wantedName,
      )
      if (matched) {
        const matchedSha1 = matched.hashes.find((h) => h.algo === HashAlgo.Sha1)?.value
        entry.resolved = withSource(entry.file, {
          curseforge: { projectId: matched.modId, fileId: matched.id },
          hashes: matchedSha1 ? { sha1: matchedSha1 } : {},
          size: matched.fileLength,
        })
        entry.matchedBy = 'curseforge-name'
        entry.matchName = mod.name
        return true
      }
    }
    return false
  }

  function matchByDependencies(targets: UnresolvedFileEntry[]) {
    const installation = dependenciesCheck.installation.value
    if (installation.length === 0) return
    for (const entry of targets) {
      const sha1 = entry.file.hashes.sha1
      const dep = installation.find(([f]) =>
        getFileName(f.path) === entry.fileName ||
        (sha1 && f.hashes.sha1 === sha1),
      )
      if (dep) {
        const [depFile, sourceMod] = dep
        entry.resolved = withSource(entry.file, {
          modrinth: depFile.modrinth,
          curseforge: depFile.curseforge,
          downloads: depFile.downloads,
          hashes: depFile.hashes,
          size: depFile.size,
        })
        entry.matchedBy = 'dependency'
        entry.matchName = sourceMod.name
      }
    }
  }

  const { refresh: search, refreshing: searching, error: searchError } = useRefreshable(async () => {
    const runtimes = runtime.value
    const targets = entries.value.filter((e) => !e.resolved && !e.ignore)
    if (targets.length === 0) return

    await matchByModrinthHash(targets)

    await dependenciesCheck.refresh().catch(() => undefined)
    matchByDependencies(targets.filter((e) => !e.resolved))

    const remaining = targets.filter((e) => !e.resolved)
    await Promise.allSettled(remaining.map(async (entry) => {
      if (await matchByModrinthName(entry, runtimes)) return
      await matchByCurseforgeName(entry, runtimes)
    }))

    entries.value = [...entries.value]
  })

  const matchedEntries = computed(() => entries.value.filter((e) => e.resolved && !e.ignore))
  const ignoredEntries = computed(() => entries.value.filter((e) => e.ignore))

  const { refresh: install, refreshing: installing, error: installError } = useRefreshable(async () => {
    const matched = matchedEntries.value
    if (matched.length === 0) return
    const files: InstanceFile[] = matched.map((e) => {
      const f = e.resolved!
      return {
        path: f.path,
        hashes: { ...f.hashes },
        size: f.size,
        modrinth: f.modrinth ? { ...f.modrinth } : undefined,
        curseforge: f.curseforge ? { ...f.curseforge } : undefined,
        downloads: f.downloads ? [...f.downloads] : undefined,
      }
    })
    await installInstanceFiles({
      path: path.value,
      oldFiles: [],
      files,
    })
  })

  async function ignoreSelected() {
    const ignored = ignoredEntries.value.map((e) => e.file.path)
    if (ignored.length === 0) return
    await dismissUnresolvedFiles(path.value, ignored)
  }

  return {
    entries,
    search,
    searching,
    searchError,
    install,
    installing,
    installError,
    ignoreSelected,
    matchedEntries,
    ignoredEntries,
  }
}
