export interface Host {
  isDefaultProtocolClient(protocol: string, path?: string, args?: string[]): boolean

  setAsDefaultProtocolClient(protocol: string, path?: string, args?: string[]): boolean

  requestSingleInstanceLock(): boolean

  getVersion(): string

  getLocale(): string

  getLocaleCountryCode(): string

  quit(): void

  exit(code?: number): void

  getPath(key: 'home' | 'appData' | 'userData' | 'sessionData' | 'temp' | 'exe' | 'module' | 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos' | 'recent' | 'logs' | 'crashDumps'): string

  whenReady(): Promise<void>

  relaunch(options?: { args?: string[] }): void

  getGPUInfo(type: 'complete' | 'basic'): Promise<{
    gpuDevice?: {
      active?: boolean
      vendorId: number
      deviceId: number
      deviceString?: string
      driverVendor?: string
      driverVersion?: string
    }[]
  }>
}
