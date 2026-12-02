export interface AppManifest {
  name: string
  description?: string

  backgroundColor?: string
  screenshots?: Array<{
    sizes?: string | 'any'
    src: string
    type?: string
  }>
  iconUrls: {
    icon: string
    darkIcon?: string

    trayIcon?: string
    darkTrayIcon?: string

    dockIcon?: string
    darkDockIcon?: string
  }

  ratio?: boolean
  minWidth?: number
  minHeight?: number

  defaultWidth?: number
  defaultHeight?: number
}

export interface InstalledAppManifest extends Required<AppManifest> {
  url: string
  iconSets: {
    icon: string
    darkIcon: string

    trayIcon: string
    darkTrayIcon: string

    dockIcon: string
    darkDockIcon: string
  }

  minWidth: number
  minHeight: number
  vibrancy: boolean
}

export interface AppsHost {
  getInstalledApps(): Promise<InstalledAppManifest[]>
  installApp(url: string): Promise<InstalledAppManifest>
  createShortcut(url: string): Promise<void>

  uninstallApp(url: string): Promise<void>
  getDefaultApp(): Promise<string>

  bootAppByUrl(url: string): Promise<void>

  getAppInfo(url: string): Promise<AppManifest>
}
