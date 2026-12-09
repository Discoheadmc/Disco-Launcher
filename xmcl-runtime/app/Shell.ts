export interface Shell {
  openDirectory(path: string): Promise<boolean>

  openInBrowser(url: string): Promise<boolean>

  showItemInFolder(path: string): void

  createShortcut(path: string, link: {
    appUserModelId?: string
    args?: string
    cwd?: string
    description?: string
    icon?: string
    iconIndex?: number
    target: string
    toastActivatorClsid?: string
  }): boolean
}
