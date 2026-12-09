import { InstanceResourcesService } from './InstanceResourcesService'
import { ServiceKey } from './Service'

export type BlueprintFormatType = 'litematic' | 'schem' | 'schematic' | 'structure' | 'buildinggadget'

export interface BlueprintMaterial {
  block: string
  count: number
}

export interface BlueprintBlockState {
  name: string
  properties?: Record<string, string>
}

export interface BlueprintInfo {
  format: string
  name?: string
  author?: string
  description?: string
  dataVersion?: number
  size: { x: number; y: number; z: number }
  blockCount: number
  materials: BlueprintMaterial[]
  palette: BlueprintBlockState[]
  voxels: number[]
}

export interface BlueprintConvertOptions {
  instancePath: string
  fileName: string
  target: BlueprintFormatType
  output?: string
}

export interface BlueprintReplaceOptions {
  instancePath: string
  fileName: string
  replacements: { from: string; to: string }[]
  mode: 'simple' | 'precise'
  output?: string
}

export interface InstanceBlueprintsService extends InstanceResourcesService {
  getBlueprintInfo(instancePath: string, fileName: string): Promise<BlueprintInfo>
  getBlockNames(blocks: string[], locale: string): Promise<Record<string, string>>
  convertBlueprint(options: BlueprintConvertOptions): Promise<string>
  replaceBlueprintBlocks(options: BlueprintReplaceOptions): Promise<string>
}

export const InstanceBlueprintsServiceKey: ServiceKey<InstanceBlueprintsService> = 'InstanceBlueprintsService'
