import type { InstanceFile } from '@xmcl/instance'
import type { SharedState } from '../util/SharedState'
import type { ServiceKey } from './Service'

export interface ModGroupData {
  color: string
  files: string[]
}

export type InstanceContentGroupType = 'mods' | 'resourcepacks' | 'shaderpacks'

export function normalizeModFileName(path: string) {
  const normalizedPath = path.replace(/\\/g, '/')
  return normalizedPath.slice(normalizedPath.lastIndexOf('/') + 1).replace(/\.disabled$/, '')
}

export function getModUpgradeFilenameMappings(oldFiles: readonly InstanceFile[], files: readonly InstanceFile[]) {
  const newFilesByProject = new Map<string, InstanceFile>()
  for (const file of files) {
    const identity = file.modrinth
      ? `modrinth:${file.modrinth.projectId}`
      : file.curseforge
        ? `curseforge:${file.curseforge.projectId}`
        : undefined
    if (identity) newFilesByProject.set(identity, file)
  }

  const mappings: Record<string, string> = {}
  for (const oldFile of oldFiles) {
    const identity = oldFile.modrinth
      ? `modrinth:${oldFile.modrinth.projectId}`
      : oldFile.curseforge
        ? `curseforge:${oldFile.curseforge.projectId}`
        : undefined
    const newFile = identity ? newFilesByProject.get(identity) : undefined
    if (!newFile) continue
    const oldName = normalizeModFileName(oldFile.path)
    const newName = normalizeModFileName(newFile.path)
    if (oldName !== newName) mappings[oldName] = newName
  }
  return mappings
}

export function migrateModGroupFilenames(groups: Record<string, ModGroupData>, mappings: Record<string, string>) {
  let changed = false
  const migrated = Object.fromEntries(Object.entries(groups).map(([name, group]) => [name, {
    ...group,
    files: group.files.map((file) => {
      const replacement = mappings[normalizeModFileName(file)]
      if (!replacement) return file
      changed = true
      return replacement
    }),
  }]))
  return changed ? migrated : groups
}

export class InstanceModsGroupState {
  groups: Record<string, ModGroupData> = {}

  groupsSet(groups: Record<string, ModGroupData>) {
    this.groups = groups
  }
}

export interface ModGroupRules extends Record<string, string[]> {
}

export function InstanceGroupStateKey(path: string, type: InstanceContentGroupType = 'mods') {
  return `instance-${type}-group-state://${path}`
}

export function getInstanceGroupFileName(type: InstanceContentGroupType = 'mods') {
  return type === 'mods' ? 'mod-groups.json' : `${type}-groups.json`
}

export const SharedGroupRulesKey = 'shared-mod-group-rules'

export interface InstanceModsGroupService {
  getGroupState(instancePath: string, type?: InstanceContentGroupType): Promise<SharedState<InstanceModsGroupState>>

  updateModsGroups(instancePath: string, groups: Record<string, ModGroupData>, type?: InstanceContentGroupType): Promise<void>
  
  getSharedGroupRules(): Promise<ModGroupRules>
  
  updateSharedGroupRules(mapping: ModGroupRules, replaceGroups?: string[]): Promise<void>
}

export const InstanceModsGroupServiceKey: ServiceKey<InstanceModsGroupService> = 'InstanceModsGroupService'