import type { InstanceFile } from '@xmcl/instance'
import type { ModFile } from '@/util/mod'
import { normalizeModFileName } from '@xmcl/runtime-api'

export type ModDependencyInstallation = [InstanceFile, ModFile]

export function getModDependencyIdentity(file: InstanceFile): string {
  if (file.modrinth) return `modrinth:${file.modrinth.projectId}`
  if (file.curseforge) return `curseforge:${file.curseforge.projectId}`
  return `path:${normalizeModFileName(file.path).toLocaleLowerCase()}`
}

export function deduplicateModDependencyInstallations(
  installations: ModDependencyInstallation[],
): ModDependencyInstallation[] {
  const unique = new Map<string, ModDependencyInstallation>()
  for (const installation of installations) {
    const identity = getModDependencyIdentity(installation[0])
    if (!unique.has(identity)) unique.set(identity, installation)
  }
  return [...unique.values()]
}
