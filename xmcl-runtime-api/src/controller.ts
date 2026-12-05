import { GenericEventEmitter } from './events'

export interface FileFilter {
  extensions: string[]
  name: string
}
export interface OpenDialogOptions {
  title?: string
  defaultPath?: string
  buttonLabel?: string
  filters?: FileFilter[]
  properties?: Array<'openFile' | 'openDirectory' | 'multiSelections' | 'showHiddenFiles' | 'createDirectory' | 'promptToCreate' | 'noResolveAliases' | 'treatPackageAsDirectory' | 'dontAddToRecent'>
  message?: string
  securityScopedBookmarks?: boolean
}

export interface SaveDialogOptions {
  title?: string
  defaultPath?: string
  buttonLabel?: string
  filters?: FileFilter[]
  message?: string
  nameFieldLabel?: string
  showsTagField?: boolean
  properties?: Array<'showHiddenFiles' | 'createDirectory' | 'treatPackageAsDirectory' | 'showOverwriteConfirmation' | 'dontAddToRecent'>
  securityScopedBookmarks?: boolean
}

interface WindowControllerEventMap {
  maximize: boolean
  minimize: boolean
  navigate: string
}

export interface MonitorInfo {
  id: string
  label: string
  width: number
  height: number
  primary: boolean
}

export interface WindowController extends GenericEventEmitter<WindowControllerEventMap> {
  show(): void
  flashFrame(): void

  focus(): void
  hide(): void

  close(): void
  minimize(): void
  maximize(): void

  queryAudioPermission(): Promise<boolean>

  getMonitors(): Promise<MonitorInfo[]>

  writeClipboard(text: string): void

  writeClipboardImage(imageUrl: string): void

  getPathForFile(file: File): string

  findInPage(text: string, options?: {
    forward?: boolean
    findNext?: boolean
    matchCase?: boolean
  }): void

  startProfiling(): void

  stopProfiling(): void

  stopFindInPage(): void

  showOpenDialog(options: OpenDialogOptions): Promise<{
    canceled: boolean
    filePaths: string[]
    bookmarks?: string[]
  }>
  showSaveDialog(options: SaveDialogOptions): Promise<{
    canceled: boolean
    filePath?: string
    bookmark?: string
  }>

  setTranslucent(enable: boolean): void
}
