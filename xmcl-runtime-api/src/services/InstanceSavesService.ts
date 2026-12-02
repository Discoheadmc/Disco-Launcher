import { Exception, InstanceNotFoundException } from '../entities/exception'
import { InstallMarketOptions, InstallMarketOptionWithInstance } from '../entities/market'
import { InstanceDatapack, InstanceSave, InstanceSaveHeader, SaveDatapacks, SaveMetadata, Saves } from '../entities/save'
import { SharedState } from '../util/SharedState'
import { ServiceKey } from './Service'

export interface ExportSaveOptions {
  instancePath: string
  saveName: string
  destination: string
  zip?: boolean
}
export interface ImportSaveOptions {
  path: string
  instancePath: string
  curseforge?: {
    projectId: number
    fileId: number
  }
  saveName?: string
}

export interface DeleteSaveOptions {
  saveName: string
  instancePath?: string
}

export interface ShareSaveOptions {
  saveName: string
  instancePath: string
}

export interface UpdateSaveOptions {
  instancePath: string
  saveName: string
  metadata: Partial<Pick<SaveMetadata, 'seed' | 'difficulty' | 'cheat' | 'levelName'>>
}

export interface CloneSaveOptions {
  srcInstancePath: string
  destInstancePath: string | string[]
  saveName: string
  newSaveName?: string
}

export function getInstanceSaveKey(path: string) {
  return `instance-saves://${path}`
}

export interface ImportDatapackOptions {
  savePath: string
  path: string
}

export interface DeleteDatapackOptions {
  savePath: string
  fileName: string
}

export type InstallDatapackMarketOptions = InstallMarketOptions & {
  savePath: string
}

export interface LinkSaveAsServerWorldOptions {
  instancePath: string
  saveName: string
}

export interface SaveRegionInfo {
  regionX: number
  regionZ: number
}

export interface RenderedSaveRegion {
  regionX: number
  regionZ: number
  data: Uint8Array
  chunks: boolean[]
}

export interface DeleteSaveChunksOptions {
  savePath: string
  dimension: string
  chunks: Array<{ chunkX: number; chunkZ: number }>
}

export interface SaveChunkData {
  chunkX: number
  chunkZ: number
  compression: number
  data: Uint8Array
}

export interface CopySaveChunksOptions {
  savePath: string
  dimension: string
  chunks: Array<{ chunkX: number; chunkZ: number }>
}

export interface PasteSaveChunksOptions {
  savePath: string
  dimension: string
  chunks: SaveChunkData[]
  offsetX?: number
  offsetZ?: number
}

export interface InstanceSavesService {
  showDirectory(instancePath: string): Promise<void>
  getInstanceSaves(path: string): Promise<InstanceSaveHeader[]>
  watch(path: string): Promise<SharedState<Saves>>
  cloneSave(options: CloneSaveOptions): Promise<void>

  shareSave(options: ShareSaveOptions): Promise<void>
  updateSave(options: UpdateSaveOptions): Promise<void>
  deleteSave(options: DeleteSaveOptions): Promise<void>
  importSave(options: ImportSaveOptions): Promise<string>
  exportSave(options: ExportSaveOptions): Promise<void>
  linkSharedSave(instancePath: string): Promise<void>

  isSaveLinked(instancePath: string): Promise<boolean>
  unlinkSharedSave(instancePath: string): Promise<void>
  getSharedSaves(): Promise<InstanceSave[]>

  linkSaveAsServerWorld(options: LinkSaveAsServerWorldOptions): Promise<void>

  getLinkedSaveWorld(instancePath: string): Promise<string | undefined>
  installFromMarket(options: InstallMarketOptionWithInstance): Promise<string>

  getWorldGenSettings(instancePath: string): Promise<{
    seed: bigint
    dimensions: Record<string, {
      type: string
      generator: {
        type: string
        biome_source?: any
        settings?: any
      }
    }>
  } | undefined>

  listSaveDimensions(savePath: string): Promise<string[]>
  getSaveRegions(savePath: string, dimension: string): Promise<SaveRegionInfo[]>
  renderSaveRegion(savePath: string, dimension: string, regionX: number, regionZ: number, maxHeight?: number): Promise<RenderedSaveRegion>
  deleteSaveChunks(options: DeleteSaveChunksOptions): Promise<void>
  copySaveChunks(options: CopySaveChunksOptions): Promise<SaveChunkData[]>
  pasteSaveChunks(options: PasteSaveChunksOptions): Promise<void>

  watchSaveDatapacks(savePath: string): Promise<SharedState<SaveDatapacks>>
  getInstanceSaveDatapacks(instancePath: string): Promise<InstanceDatapack[]>
  importDatapack(options: ImportDatapackOptions): Promise<string>
  deleteDatapack(options: DeleteDatapackOptions): Promise<void>
  installDatapackFromMarket(options: InstallDatapackMarketOptions): Promise<string[]>
}

export const InstanceSavesServiceKey: ServiceKey<InstanceSavesService> = 'InstanceSavesService'

export type ImportSaveExceptions =
  | {
    type: 'instanceImportIllegalSave'
    path: string
  }
  | {
    type: 'instanceImportMissingPath'
  }

export class ImportSaveException extends Exception<ImportSaveExceptions> { }
