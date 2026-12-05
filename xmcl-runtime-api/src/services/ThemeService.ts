import { ServiceKey } from './Service'
import { GenericEventEmitter } from '../events'

export interface MediaData {
  url: string
  type: 'audio' | 'video' | 'image' | 'font'
  mimeType: string
}

export interface ThemeServiceEventMap {
  'custom-css-changed': string
}

export interface ThemeData {
  ui: string
  version: number
  assets: Record<string, MediaData | MediaData[]>
  colors?: Record<string, string>
  settings?: Record<string, string | number | boolean | Record<string, unknown>>
}

export interface StoredTheme {
  name: string
}

export interface ThemeService extends GenericEventEmitter<ThemeServiceEventMap> {
  addMedia(filePath: string): Promise<MediaData>
  removeMedia(url: string): Promise<void>
  showMediaItemInFolder(url: string): Promise<void>

  getDesktopWallpaper(): Promise<string | undefined>

  getCurrentTheme(): Promise<ThemeData | undefined>
  setCurrentTheme(data: ThemeData): Promise<void>

  getStoredThemes(): Promise<StoredTheme[]>
  saveThemeToStore(name: string): Promise<void>
  loadThemeFromStore(name: string): Promise<ThemeData>
  deleteStoredTheme(name: string): Promise<void>

  exportTheme(destinationFile: string): Promise<string>
  importTheme(zipFilePath: string): Promise<ThemeData>

  getCustomCss(): Promise<string>
  setCustomCss(css: string): Promise<void>
}

export const ThemeServiceKey: ServiceKey<ThemeService> = 'ThemeService'
