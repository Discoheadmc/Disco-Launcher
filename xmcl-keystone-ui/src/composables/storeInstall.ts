import type { File, FileModLoaderType } from '@xmcl/curseforge'
import type { ProjectVersion } from '@xmcl/modrinth'
import type { DialogKey } from './dialog'
import type { StoreContentType } from './storeContentType'

export type InstallableStoreContentType = Exclude<StoreContentType, 'modpack'>

export interface StoreInstallTargetsPayload {
  market: 'modrinth' | 'curseforge'
  projectId: string
  icon?: string
  title: string
  contentType: InstallableStoreContentType
}

export const StoreInstallTargetsDialogKey: DialogKey<StoreInstallTargetsPayload> = 'store-install-targets'

export type StoreTargetPickStatus = 'ok' | 'no-version' | 'loader-mismatch'

export interface StoreTargetPickOk<T> {
  status: 'ok'
  target: T
}
export interface StoreTargetPickFailed {
  status: Exclude<StoreTargetPickStatus, 'ok'>
}

export function pickModrinthVersion(
  versions: ProjectVersion[],
  minecraft: string,
  loaders: string[],
  contentType: InstallableStoreContentType,
): StoreTargetPickOk<ProjectVersion> | StoreTargetPickFailed {
  const compatible = versions.filter(v => !minecraft || v.game_versions.includes(minecraft))
  if (compatible.length === 0) {
    return { status: 'no-version' }
  }
  if (contentType === 'resourcepack') {
    return { status: 'ok', target: compatible[0] }
  }
  const matched = compatible.find(v => loaders.some(l => v.loaders.includes(l)))
  return matched ? { status: 'ok', target: matched } : { status: 'loader-mismatch' }
}

export function pickCurseforgeFile(
  files: File[],
  loaderType: FileModLoaderType | undefined,
  contentType: InstallableStoreContentType,
  hasModLoaderTypes: (file: File) => Set<FileModLoaderType>,
): StoreTargetPickOk<File> | StoreTargetPickFailed {
  if (files.length === 0) {
    return { status: 'no-version' }
  }
  if (contentType === 'resourcepack') {
    return { status: 'ok', target: files[0] }
  }
  if (!loaderType) {
    return { status: 'loader-mismatch' }
  }
  const matched = files.find(f => hasModLoaderTypes(f).has(loaderType))
  return matched ? { status: 'ok', target: matched } : { status: 'loader-mismatch' }
}
