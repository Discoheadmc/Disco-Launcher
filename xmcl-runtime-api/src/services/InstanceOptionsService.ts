import type { Frame as GameSetting } from '@xmcl/gamesetting'
import type { ShaderOptions } from '../entities/shaderpack'
import type { SharedState } from '../util/SharedState'
import type { ServiceKey } from './Service'
export interface EditGameSettingOptions extends GameSetting {
  instancePath: string
}

export interface EditShaderOptions extends ShaderOptions {
  instancePath: string
}

export interface GameOptions {
  resourcePacks: Array<string>
  anaglyph3d: boolean | undefined
  ao: any
  useVbo: boolean | undefined
  enableVsync: boolean | undefined
  difficulty: any
  entityShadows: boolean | undefined
  fboEnable: boolean | undefined
  fullscreen: boolean | undefined
  renderDistance: GameSetting['renderDistance']
  fancyGraphics: boolean | undefined
  renderClouds: 'fast' | boolean | undefined
  lang: string
  shaderPack: string
}

export function getInstanceGameOptionKey(path: string) {
  return 'instance-game-option://' + path
}

export class GameOptionsState implements GameOptions {
  resourcePacks = []
  anaglyph3d = undefined
  ao = undefined
  useVbo = undefined
  enableVsync = undefined
  difficulty = undefined
  entityShadows = undefined
  fboEnable = undefined
  fullscreen = undefined
  renderDistance = undefined
  fancyGraphics = undefined
  renderClouds = undefined
  lang = ''
  shaderPack = ''
  eula = false

  gameOptionsSet(settings: GameSetting) {
    const container = this as Record<string, any>
    if (settings.resourcePacks && settings.resourcePacks instanceof Array) {
      container.resourcePacks = [...settings.resourcePacks]
    }
    for (const [key, value] of Object.entries(settings)) {
      if (key in container) {
        container[key] = value
      }
    }
  }

  shaderPackSet(pack: string) {
    this.shaderPack = pack
  }

  eulaSet(value: boolean) {
    this.eula = value
  }
}

export interface GameLanguageEntry {
  code: string
  name: string
  region: string
}

export interface InstanceOptionsService {
  watch(path: string): Promise<SharedState<GameOptionsState>>
  getShaderOptions(instancePath: string): Promise<ShaderOptions>
  getGameOptions(
    instancePath: string,
    options?: { createIfMissing?: boolean },
  ): Promise<GameSetting>
  editGameSetting(options: EditGameSettingOptions): Promise<void>
  getGameLanguages(instancePath: string): Promise<{
    languages: GameLanguageEntry[]
    approximate: boolean
  }>
  isGameOptionsLinked(instancePath: string): Promise<boolean>
  linkGameOptions(instancePath: string): Promise<void>
  unlinkGameOptions(instancePath: string): Promise<void>
  editShaderOptions(options: EditShaderOptions): Promise<void>
  showOptionsFileInFolder(instancePath: string): Promise<void>

  showShaderOptionsInFolder(instancePath: string): Promise<void>

  editIrisShaderOptions(options: EditShaderOptions): Promise<void>

  editOculusShaderOptions(options: EditShaderOptions): Promise<void>

  getIrisShaderOptions(instancePath: string): Promise<Record<string, string>>

  getOculusShaderOptions(instancePath: string): Promise<Record<string, string>>

  getEULA(instancePath: string): Promise<boolean>

  setEULA(instancePath: string, value: boolean): Promise<void>

  getServerProperties(instancePath: string): Promise<Record<string, string>>

  setServerProperties(instancePath: string, properties: Record<string, string | number | boolean>): Promise<void>

  getServerFile(instancePath: string, file: string): Promise<string>

  setServerFile(instancePath: string, file: string, content: string): Promise<void>

  getInstanceConfigFiles(instancePath: string): Promise<string[]>

  getInstanceConfig(instancePath: string, filePath: string): Promise<string>

  setInstanceConfig(instancePath: string, filePath: string, content: string): Promise<void>
  removeInstanceConfig(instancePath: string, filePath: string): Promise<void>
}

export const InstanceOptionsServiceKey: ServiceKey<InstanceOptionsService> = 'InstanceOptionsService'
