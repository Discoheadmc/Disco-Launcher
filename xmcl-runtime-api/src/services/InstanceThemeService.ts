import { ServiceKey } from './Service'
import { MediaData, ThemeData } from './ThemeService'

export interface InstanceThemeService {
  getInstanceTheme(instancePath: string): Promise<ThemeData | undefined>

  setInstanceTheme(instancePath: string, theme: ThemeData | undefined): Promise<void>

  getInstanceCustomCss(instancePath: string): Promise<string>

  setInstanceCustomCss(instancePath: string, css: string): Promise<void>

  addMedia(instancePath: string, filePath: string): Promise<MediaData>

  removeMedia(instancePath: string, url: string): Promise<void>

  copyMediaFromGlobal(instancePath: string, url: string): Promise<MediaData>

  showMediaInFolder(instancePath: string, url: string): Promise<void>
}

export const InstanceThemeServiceKey: ServiceKey<InstanceThemeService> = 'InstanceThemeService'
