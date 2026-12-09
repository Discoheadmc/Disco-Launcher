import { getInstanceGroupFileName, InstanceContentGroupType, InstanceModsGroupService as IInstanceModsGroupService, InstanceModsGroupState, InstanceGroupStateKey, InstanceModsGroupServiceKey, ModGroupRules, SharedState, ModGroupData } from '@xmcl/runtime-api'
import { FSWatcher } from 'chokidar'
import { ensureFile, pathExists, readFile, writeFile } from 'fs-extra'
import { join } from 'path'
import { Inject, LauncherAppKey } from '~/app'
import { AbstractService, ExposeServiceKey, ServiceStateManager } from '~/service'
import { AnyError } from '@xmcl/utils'
import { LauncherApp } from '../app/LauncherApp'

@ExposeServiceKey(InstanceModsGroupServiceKey)
export class InstanceModsGroupService extends AbstractService implements IInstanceModsGroupService {
  constructor(@Inject(LauncherAppKey) app: LauncherApp) {
    super(app)
  }

  async getGroupState(instancePath: string, type: InstanceContentGroupType = 'mods'): Promise<SharedState<InstanceModsGroupState>> {
    if (!instancePath) throw new AnyError('GetGroupStateError', 'Cannot get group state on empty path')
    if (type !== 'mods' && type !== 'resourcepacks' && type !== 'shaderpacks') {
      throw new AnyError('GetGroupStateError', `Unsupported content group type: ${type}`)
    }

    const stateManager = await this.app.registry.get(ServiceStateManager)

    return stateManager.registerOrGet(InstanceGroupStateKey(instancePath, type), async () => {
      const state = new InstanceModsGroupState()

      const groupsPath = join(instancePath, getInstanceGroupFileName(type))

      const loadGroups = async () => {
        const data = await readFile(groupsPath, 'utf-8').catch(() => undefined)
        if (!data) return false
        try {
          const groups = JSON.parse(data)
          if (typeof groups !== 'object') return false
          state.groupsSet(groups)
          return true
        } catch (error) {
          this.warn(`Failed to read mod groups from ${groupsPath}`, error)
          return false
        }
      }

      await loadGroups()

      const watcher = new FSWatcher()
      watcher.add(groupsPath)
      watcher.on('all', async (e) => {
        if (e === 'add' || e === 'change') {
          await loadGroups()
        } else {
          state.groupsSet({})
        }
      })

      const dispose = () => {
        watcher.close()
      }

      return [state, dispose]
    })
  }

  async updateModsGroups(instancePath: string, groups: Record<string, ModGroupData>, type: InstanceContentGroupType = 'mods'): Promise<void> {
    const groupState = await this.getGroupState(instancePath, type)
    const groupsPath = join(instancePath, getInstanceGroupFileName(type))

    groupState.groupsSet(groups)
    try {
      await ensureFile(groupsPath)
      await writeFile(groupsPath, JSON.stringify(groups, null, 2), 'utf-8')
    } catch (e) {
      this.warn(`Failed to save mod groups to ${groupsPath}`, e)
    }

    this.log(`Updated ${type} groups for instance ${instancePath} with ${Object.keys(groups).length} groups`)
  }

  async getSharedGroupRules(): Promise<ModGroupRules> {
    const appDataPath = this.app.appDataPath
    const rulesPath = join(appDataPath, 'shared-mod-group-rules.json')

    try {
      if (await pathExists(rulesPath)) {
        const data = await readFile(rulesPath, 'utf-8')
        const rules = JSON.parse(data)
        return rules
      }
    } catch (e) {
      this.warn(`Failed to load shared group rules from ${rulesPath}`, e)
    }

    return {}
  }

  async updateSharedGroupRules(groupRules: Record<string, string[]>, replaceGroups: string[] = []): Promise<void> {
    const appDataPath = this.app.appDataPath
    const rulesPath = join(appDataPath, 'shared-mod-group-rules.json')

    const sharedRules = await this.getSharedGroupRules()
    const newRules = {} as ModGroupRules

    const visited = new Set<string>()
    const replaceSet = new Set(replaceGroups)

    for (const [key, modIds] of Object.entries(groupRules)) {
      if (!newRules[key]) {
        newRules[key] = []
      }

      for (const modId of modIds) {
        if (!newRules[key].includes(modId)) {
          newRules[key].push(modId)
        }
        visited.add(modId)
      }
    }

    for (const [key, modIds] of Object.entries(sharedRules)) {
      if (replaceSet.has(key)) {
        continue
      }
      if (!newRules[key]) {
        newRules[key] = []
      }

      for (const modId of modIds) {
        if (visited.has(modId)) {
          continue
        }
        if (!newRules[key].includes(modId)) {
          newRules[key].push(modId)
        }
        visited.add(modId)
      }
    }

    try {
      await ensureFile(rulesPath)
      await writeFile(rulesPath, JSON.stringify(newRules, null, 2), 'utf-8')
      this.log(`Updated shared group rules with ${Object.keys(newRules).length} new or changed mod ID mappings`)
    } catch (e) {
      this.warn(`Failed to save shared group rules to ${rulesPath}`, e)
      throw new AnyError('UpdateSharedGroupRulesError', `Failed to save shared group rules: ${e}`)
    }
  }
}