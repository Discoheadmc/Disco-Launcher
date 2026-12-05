// eslint-disable-next-line @typescript-eslint/no-var-requires
require('graceful-fs').gracefulify(require('fs'))

// eslint-disable-next-line import/first
import { app } from 'electron'
// eslint-disable-next-line import/first
import ElectronLauncherApp from './ElectronLauncherApp'

if (process.env.APPIMAGE) {
  app.commandLine.appendSwitch('no-sandbox')
}

if (process.env.XMCL_E2E) {
  Object.defineProperty(globalThis, '__xmclE2EProbeHttp', {
    configurable: true,
    value: async (url: string) => {
      const { request } = await import('undici')
      const res = await request(url, { method: 'GET' })
      const body = await res.body.text()
      return { status: res.statusCode, bodyLength: body.length }
    },
  })
}

new ElectronLauncherApp().start()
