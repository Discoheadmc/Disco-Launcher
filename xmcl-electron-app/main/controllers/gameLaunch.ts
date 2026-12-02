import { ElectronController } from '@/ElectronController'
import { isMonitorSelectionSupported, moveWindowToMonitor } from '@/utils/moveWindowToMonitor'
import { LaunchService } from '@xmcl/runtime/launch'
import { Settings } from '@xmcl/runtime-api'
import { kSettings } from '@xmcl/runtime/settings'
import { screen, systemPreferences } from 'electron'
import { ControllerPlugin } from './plugin'

export const gameLaunch: ControllerPlugin = function (this: ElectronController) {
  let windowReleasedForMemory = false
  let settingsState: Settings | undefined

  this.app.waitEngineReady().then(async () => {
    try {
      settingsState = await this.app.registry.get(kSettings)
    } catch (e) {
      this.logger.warn('Failed to resolve settings for game launch window behavior')
      this.logger.warn(e as Error)
    }
    this.app.registry.get(LaunchService).then((service) => {
      service.on('minecraft-window-ready', ({ hideLauncher, pid, resolution }) => {
        if (isMonitorSelectionSupported() && resolution?.fullscreen && resolution.monitor) {
          const monitor = screen.getAllDisplays().find(display => String(display.id) === resolution.monitor)
          if (monitor) {
            if (process.platform !== 'darwin' || systemPreferences.isTrustedAccessibilityClient(true)) {
              moveWindowToMonitor(pid, monitor.bounds).catch((error) => this.logger.warn(error))
            } else {
              this.logger.warn('macOS Accessibility permission is required to move Minecraft to another monitor')
            }
          }
        }
        if (this.mainWin && !this.mainWin.isDestroyed() && (this.mainWin.isVisible() || this.mainWin.isMinimized())) {
          const wc = this.mainWin.webContents
          if (wc && !wc.isDestroyed()) {
            try {
              wc.send('minecraft-window-ready')
            } catch {
              // window torn down mid-send
            }
          }

          if (hideLauncher) {
            const freeMemory = settingsState?.globalFreeMemoryWhileGameRunning ?? true
            if (freeMemory) {
              windowReleasedForMemory = true
              this.mainWin.close()
            } else {
              this.mainWin.hide()
            }
          }
        }
      }).on('minecraft-start', ({ showLog }) => {
        this.parking = service.getProcesses().length > 0
        if (!this.getLoggerWindow() && showLog) {
          this.createMonitorWindow()
        }
      }).on('minecraft-exit', (status) => {
        this.parking = service.getProcesses().length > 0
        if (this.parking) {
          if (this.mainWin && !this.mainWin.isDestroyed() && !this.mainWin.isVisible()) {
            this.mainWin.show()
          }
        } else if (windowReleasedForMemory || !this.mainWin || this.mainWin.isDestroyed()) {
          windowReleasedForMemory = false
          if (this.activatedManifest) {
            this.activate(this.activatedManifest).catch((error) => this.logger.warn(error))
          }
        } else if (this.mainWin && !this.mainWin.isDestroyed() && !this.mainWin.isVisible()) {
          this.mainWin.show()
        }
        this.app.controller.broadcast('minecraft-exit', status)
        const loggerWin = this.getLoggerWindow()
        if (loggerWin) {
          if (service.getProcesses().length === 0 && !status.crashReport && status.code === 0) {
            loggerWin.close()
            this.loggerWin = undefined
          }
        }
      })
    })
  })
}
