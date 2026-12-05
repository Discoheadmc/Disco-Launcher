import { File, FileModLoaderType } from '@xmcl/curseforge'
import type { ProjectVersion } from '@xmcl/modrinth'
import type { CollectionContentType, CollectionEntry } from '@xmcl/runtime-api'

export interface CollectionResolveTarget {
  minecraft: string
  loaders: string[]
  contentType: CollectionContentType
}

export type ResolvedCandidate =
  | { provider: 'modrinth'; versionId: string; version: ProjectVersion; icon?: string }
  | { provider: 'curseforge'; fileId: number; file: File; icon?: string }

export type ResolveFailureReason = 'incompatible' | 'not-found' | 'error'

export interface ResolveResult {
  entry: CollectionEntry
  candidate?: ResolvedCandidate
  reason?: ResolveFailureReason
  error?: unknown
}

export interface ModrinthResolveClient {
  getProjectVersions(
    projectId: string,
    options: { loaders?: string[]; gameVersions?: string[] },
    signal?: AbortSignal,
  ): Promise<ProjectVersion[]>
}

export interface CurseforgeResolveClient {
  getModFiles(
    options: { modId: number; gameVersion?: string; modLoaderType?: FileModLoaderType; index?: number },
    signal?: AbortSignal,
  ): Promise<{ data: File[] }>
}

const CURSEFORGE_LOADER_TYPE: Record<string, FileModLoaderType> = {
  forge: FileModLoaderType.Forge,
  fabric: FileModLoaderType.Fabric,
  quilt: FileModLoaderType.Quilt,
  neoforge: FileModLoaderType.NeoForge,
  liteloader: FileModLoaderType.LiteLoader,
}

function curseforgeModLoaderType(target: CollectionResolveTarget): FileModLoaderType {
  if (target.contentType !== 'mods') return FileModLoaderType.Any
  const first = target.loaders.find((l) => CURSEFORGE_LOADER_TYPE[l] !== undefined)
  return first ? CURSEFORGE_LOADER_TYPE[first] : FileModLoaderType.Any
}

export async function resolveModrinthEntry(
  entry: CollectionEntry,
  target: CollectionResolveTarget,
  client: ModrinthResolveClient,
  signal?: AbortSignal,
): Promise<ResolveResult> {
  try {
    const versions = await client.getProjectVersions(entry.projectId, {
      gameVersions: target.minecraft ? [target.minecraft] : undefined,
      loaders: target.contentType === 'mods' && target.loaders.length ? target.loaders : undefined,
    }, signal)
    if (!versions || versions.length === 0) {
      return { entry, reason: 'incompatible' }
    }
    return { entry, candidate: { provider: 'modrinth', versionId: versions[0].id, version: versions[0] } }
  } catch (error) {
    return { entry, reason: 'error', error }
  }
}

export async function resolveCurseforgeEntry(
  entry: CollectionEntry,
  target: CollectionResolveTarget,
  client: CurseforgeResolveClient,
  signal?: AbortSignal,
): Promise<ResolveResult> {
  const modId = Number(entry.projectId)
  if (!Number.isInteger(modId)) {
    return { entry, reason: 'not-found' }
  }
  try {
    const { data } = await client.getModFiles({
      modId,
      gameVersion: target.minecraft || undefined,
      modLoaderType: curseforgeModLoaderType(target),
      index: 0,
    }, signal)
    if (!data || data.length === 0) {
      return { entry, reason: 'incompatible' }
    }
    return { entry, candidate: { provider: 'curseforge', fileId: data[0].id, file: data[0] } }
  } catch (error) {
    return { entry, reason: 'error', error }
  }
}

export async function resolveCollectionEntry(
  entry: CollectionEntry,
  target: CollectionResolveTarget,
  clients: { modrinth: ModrinthResolveClient; curseforge: CurseforgeResolveClient },
  signal?: AbortSignal,
): Promise<ResolveResult> {
  if (entry.provider === 'modrinth') {
    return resolveModrinthEntry(entry, target, clients.modrinth, signal)
  }
  return resolveCurseforgeEntry(entry, target, clients.curseforge, signal)
}
