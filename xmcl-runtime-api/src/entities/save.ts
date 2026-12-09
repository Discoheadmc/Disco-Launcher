import type { GameType } from '@xmcl/game-data'

export interface SaveMetadata {
  levelName: string
  mode: GameType
  cheat: boolean
  gameVersion: string
  difficulty: number
  lastPlayed: number
  time: number

  advancements: number
  seed: string
}

export interface InstanceSaveHeader {
  path: string
  instanceName: string
  name: string
  icon: string
  linkTo?: string

  curseforge?: {
    projectId: number
    fileId: number
  }
}

export interface InstanceSave extends SaveMetadata, InstanceSaveHeader {
}

export interface ResourceSaveMetadata extends SaveMetadata {
  root: string
}

export class Saves {
  saves = [] as InstanceSave[]

  instanceSaves(save: InstanceSave[]) {
    this.saves = save
  }

  instanceSaveUpdate(save: InstanceSave) {
    const existed = this.saves.find(s => s.path === save.path)
    if (existed) {
      Object.assign(existed, save)
    } else {
      this.saves.push(save)
    }
  }

  instanceSaveRemove(save: string) {
    this.saves = this.saves.filter((s) => s.path !== save)
  }
}

export interface InstanceDatapack {
  path: string
  savePath: string
  fileName: string
  name: string
  icon: string
  description: string
  packFormat: number
  mtime: number
}

export function getInstanceSaveDatapacksKey(savePath: string) {
  return `save-datapacks://${savePath}`
}

export class SaveDatapacks {
  datapacks = [] as InstanceDatapack[]

  saveDatapacks(datapacks: InstanceDatapack[]) {
    this.datapacks = datapacks
  }

  saveDatapackUpdate(datapack: InstanceDatapack) {
    const existed = this.datapacks.find(d => d.path === datapack.path)
    if (existed) {
      Object.assign(existed, datapack)
    } else {
      this.datapacks.push(datapack)
    }
  }

  saveDatapackRemove(path: string) {
    this.datapacks = this.datapacks.filter((d) => d.path !== path)
  }
}
