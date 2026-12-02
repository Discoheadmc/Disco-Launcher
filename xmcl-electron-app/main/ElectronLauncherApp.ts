import { NetworkErrorCode, NetworkException } from '@xmcl/runtime-api'
import { LauncherApp, Shell } from '@xmcl/runtime/app'
import { LAUNCHER_NAME } from '@xmcl/runtime/constant'
import { kFlights, runWithExternalHttpTrace } from '@xmcl/runtime/infra'
import { AnyError } from '@xmcl/utils'
import { Menu, app, net, shell } from 'electron'
import { readFileSync, stat } from 'fs-extra'
import { join } from 'path'
import { fetch as ufetch, FormData as UndiciFormData } from 'undici'
import { ElectronController } from './ElectronController'
import { ElectronSecretStorage } from './ElectronSecretStorage'
import { ElectronSession } from './ElectronSession'
import { IS_DEV } from './constant'
import defaultApp from './defaultApp'
import { definedPlugins } from './definedPlugins'
import { isReplayableFetchBody, splitFetchBody } from './fetchBody'
import { getOzonePlatform } from './ozonePlatform'
import { getWindowsUtils } from './utils/windowsUtils'

function readPackageVersion(path: string): string | undefined {
  try {
    const { version } = JSON.parse(readFileSync(path, 'utf-8')) as { version?: string }
    return version || undefined
  } catch {
    return undefined
  }
}

class ElectronShell implements Shell {
  showItemInFolder = shell.showItemInFolder
  async openDirectory(path: string) {
    const fstat = await stat(path).catch(() => undefined)
    if (fstat?.isDirectory()) {
      return shell.openPath(path).then(r => r !== '')
    }
    return false
  }

  async openInBrowser(url: string) {
    await shell.openExternal(url)
    return true
  }

  createShortcut(path: string, details: {


    appUserModelId?: string
    args?: string
    cwd?: string
    description?: string
    icon?: string
    iconIndex?: number
    target: string
    toastActivatorClsid?: string
  }): boolean {
    return shell.writeShortcutLink(path, details)
  }
}

const getEnv = () => {
  const isAppImage = !!process.env.APPIMAGE
  if (isAppImage) {
    return 'appimage'
  } else {
    const currentPath = app.getPath('exe')
    if (currentPath.includes('WindowsApps')) {
      return 'appx'
    } else {
      return 'raw'
    }
  }
}

function isLatin1(s: string) {
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) > 0xff) return false
  }
  return true
}

async function adaptFormDataForElectron(body: unknown) {
  if (!(body instanceof UndiciFormData)) return body

  const form = new FormData()
  for (const [name, value] of body.entries()) {
    if (typeof value === 'string') {
      form.append(name, value)
    } else {
      form.append(name, new File([await value.arrayBuffer()], value.name, {
        type: value.type,
        lastModified: value.lastModified,
      }))
    }
  }
  return form
}

function getErrorCode(e: Error) {
  let code: NetworkErrorCode | undefined
  if (e.message === 'net::ERR_CONNECTION_CLOSED') {
    code = NetworkErrorCode.CONNECTION_CLOSED
  } else if (e.message === 'net::ERR_INTERNET_DISCONNECTED') {
    code = NetworkErrorCode.INTERNET_DISCONNECTED
  } else if (e.message === 'net::ERR_TIMED_OUT') {
    code = NetworkErrorCode.TIMED_OUT
  } else if (e.message === 'net::ERR_CONNECTION_RESET') {
    code = NetworkErrorCode.CONNECTION_RESET
  } else if (e.message === 'net::ERR_CONNECTION_TIMED_OUT') {
    code = NetworkErrorCode.CONNECTION_TIMED_OUT
  } else if (e.message === 'net::ERR_NAME_NOT_RESOLVED') {
    code = NetworkErrorCode.DNS_NOTFOUND
  } else if (e.message === 'net::NETWORK_CHANGED') {
    code = NetworkErrorCode.NETWORK_CHANGED
  } else if (e.message === 'net::PROXY_CONNECTION_FAILED') {
    code = NetworkErrorCode.PROXY_CONNECTION_FAILED
  } else if (e.message === 'net::ERR_UNEXPECTED') {
    code = NetworkErrorCode.CONNECTION_RESET
  } else if (e.message === 'net::ERR_CONNECTION_ABORTED') {
    code = NetworkErrorCode.ERR_CONNECTION_ABORTED
  }
  return code
}

export default class ElectronLauncherApp extends LauncherApp {
  readonly session: ElectronSession

  private readonly reportedNonLatin1Headers = new Set<string>()

  constructor() {
    if (process.env.XMCL_E2E_APP_DATA) {
      try {
        app.setPath('appData', process.env.XMCL_E2E_APP_DATA)
        app.setPath('userData', join(process.env.XMCL_E2E_APP_DATA, LAUNCHER_NAME))
      } catch {
        // Electron may reject if app is already ready; fall back silently.
      }
    }
    try {
      app.setPath('userData', join(app.getPath('appData'), LAUNCHER_NAME))
    } catch {
      // Electron may reject if app is already ready; fall back silently.
    }

    try {
      const rawSettings = readFileSync(join(app.getPath('userData'), 'setting.json'), 'utf-8')
      const parsedSettings = JSON.parse(rawSettings) as { globalDisableHardwareAcceleration?: boolean }
      if (parsedSettings.globalDisableHardwareAcceleration === true) {
        app.disableHardwareAcceleration()
      }
    } catch {
      // No readable setting.json yet: hardware acceleration stays on.
    }

    super(app as any,
      new ElectronShell(),
      new ElectronSecretStorage(join(app.getPath('appData'), LAUNCHER_NAME, IS_DEV ? 'secret-dev' : 'secret')),
      (app) => new ElectronController(app as ElectronLauncherApp),
    (app) => ({
      checkUpdateTask: () => Promise.reject(new Error('Disco Launcher: auto-update is disabled')),
      downloadUpdate: () => Promise.reject(new Error('Disco Launcher: auto-update is disabled')),
      installUpdateAndQuit: () => Promise.reject(new Error('Disco Launcher: auto-update is disabled')),
    }),
      defaultApp,
      getEnv(),
      definedPlugins,
    )
    this.session = new ElectronSession(this)
    if (this.secretStorage instanceof ElectronSecretStorage) {
      const secretStorage = this.secretStorage
      this.registry.get(kFlights).then((flights) => {
        secretStorage.setEncryptionDisabledProvider(() => flights.safeStorageEncryption === false)
      }).catch(() => { })
    }
    if (!process.env.XMCL_E2E &&
      !app.commandLine.hasSwitch('ozone-platform') &&
      !app.commandLine.hasSwitch('ozone-platform-hint')) {
      const ozonePlatform = getOzonePlatform(process.env)
      app.commandLine.appendSwitch(
        ozonePlatform === 'auto' ? 'ozone-platform-hint' : 'ozone-platform',
        ozonePlatform,
      )
    }

    app.whenReady().then(() => {
      app.commandLine.appendSwitch('process-per-site')
      app.commandLine.appendSwitch('renderer-process-limit', '2')
      app.commandLine.appendSwitch('v8-cache-options', 'code')
      app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512 --max-semi-space-size=16')
    })
  }

  get systemLocale(): string {
    return app.getSystemLocale()
  }

  get version(): string {
    const candidates = [
      join(__dirname, '..', 'package.json'), // dev: dist/index.js
      join(__dirname, 'package.json'), // packaged: <app>/index.js
      join(app.getAppPath(), 'package.json'),
    ]
    for (const candidate of candidates) {
      const version = readPackageVersion(candidate)
      if (version) return version
    }
    return app.getVersion()
  }

  fetch: typeof fetch = async (...args: any[]) => {
    const bodies = splitFetchBody(
      await adaptFormDataForElectron(args[1]?.body),
      isReplayableFetchBody(args[1]?.headers),
    )
    const init = {
      ...args[1],
      body: bodies.primary,
      bypassCustomProtocolHandlers: true,
    }
    const fallbackInit = {
      ...init,
      body: bodies.fallback,
    }
    function assertError(e: unknown): asserts e is Error {
      if (e instanceof Error || (typeof e === 'object' && e !== null && 'message' in e && typeof (e as any).message === 'string')) {
        return
      }
      throw new TypeError(`Expected an Error, but got ${typeof e}: ${e}`)
    }
    async function handlError(e: Error, retry?: () => Promise<any>) {
      const code = getErrorCode(e)

      if (retry && (code === NetworkErrorCode.NAME_NOT_RESOLVED || code === NetworkErrorCode.CONNECTION_CLOSED || code === NetworkErrorCode.CONNECTION_RESET || !code)) {
        return await retry()
      }

      if (code) {
        throw new NetworkException({
          type: 'networkException',
          code,
        })
      }
      if (e.message.startsWith('net::')) {
        throw new AnyError('NetworkError', e.message)
      }

      throw e
    }
    return runWithExternalHttpTrace(args[0], init, async (span) => {
      let retryCount = 0
      try {
        if (init.headers && typeof init.headers === 'object' && !(init.headers instanceof Headers)) {
          delete init.headers['origin']
          delete init.headers['sec-ch-ua']
          delete init.headers['sec-ch-ua-mobile']
          delete init.headers['sec-ch-ua-platform']
          for (const k of Object.keys(init.headers)) {
            const v = init.headers[k]
            if (typeof v === 'string' && !isLatin1(v)) {
              const url = typeof args[0] === 'string' ? args[0] : (args[0] as URL)?.toString?.()
              const offendingIndex = [...v].findIndex((ch) => ch.charCodeAt(0) > 0xff)
              const offendingCode = v.charCodeAt(offendingIndex)
              this.logger.warn(`Dropping non-Latin1 header ${k}=${JSON.stringify(v)} (index ${offendingIndex} char ${offendingCode}) from fetch to ${url}`)
              if (!this.reportedNonLatin1Headers.has(k)) {
                this.reportedNonLatin1Headers.add(k)
                const breadcrumb = new Error(
                  `Non-Latin1 fetch header dropped: ${k} (value length ${v.length}, first offending char index ${offendingIndex} = 0x${offendingCode.toString(16)})`,
                )
                breadcrumb.name = 'NonLatin1HeaderDropped'
                this.logger.error(breadcrumb)
              }
              delete init.headers[k]
            }
          }
        }
        const response = await net.fetch(args[0], init) as any
        await bodies.cancelFallback()
        return response
      } catch (e) {
        assertError(e)
        return await handlError(
          e,
          bodies.retryable
            ? () => {
                retryCount++
                span?.setAttribute('http.request.resend_count', retryCount)
                return ufetch(args[0], fallbackInit).catch(handlError)
              }
            : undefined,
        )
      }
    })
  }

  windowsUtils = getWindowsUtils(this, this.logger)

  getAppInstallerStartUpUrl(): string {
    if (this.windowsUtils) {
      try {
        const uri = this.windowsUtils.getAppInstallerUri()
        const url = new URL(uri)
        const appUrl = url.searchParams.get('app') || ''
        return appUrl
      } catch {
        return ''
      }
    }
    return ''
  }

  relaunch(args?: string[]) {
    app.relaunch({ args })
    app.exit(0)
  }

  protected async setup() {
    app.on('window-all-closed', () => {
      this.emit('window-all-closed')
    })

    app.on('open-url', (event, url) => {
      event.preventDefault()
      this.protocol.handle({ url })
    }).on('second-instance', (e, argv) => {
      const last = argv[argv.length - 1]
      if (last.startsWith('disco://')) {
        this.protocol.handle({ url: last })
      } else {
        this.emit('second-instance', argv)
      }
    })

    app.whenReady().then(() => {
      Menu.setApplicationMenu(null)
    })

    await super.setup()
  }

  setProxy(url: string): void {
    this.session.setProxy(url)
  }
}
