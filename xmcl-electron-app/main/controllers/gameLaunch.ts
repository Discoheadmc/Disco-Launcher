import { ElectronController } from '@/ElectronController'
import { isMonitorSelectionSupported, moveWindowToMonitor } from '@/utils/moveWindowToMonitor'
import { LaunchService } from '@xmcl/runtime/launch'
import { Settings } from '@xmcl/runtime-api'
import { kSettings } from '@xmcl/runtime/settings'
import { screen, systemPreferences } from 'electron'
import { ControllerPlugin } from './plugin'

/**
 * Control the behavior of window during game launch/exit, and also redirect the minecraft stdout/stderr during game
 */
export const gameLaunch: ControllerPlugin = function (this: ElectronController) {
  // Set when the launcher window was closed completely (not just hidden) to
  // release its renderer/GPU memory while a game runs. The app keeps running:
  // downloads, installs, Discord presence and the tray stay alive, and the
  // window is recreated once the LAST game exits (or on demand via the tray
  // and a second-instance launch).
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
              // Close the window to free its renderer/GPU memory. The app does
              // not quit because it is parked (a game is running), so the tray,
              // background downloads and Discord presence keep working.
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
          // Other games still run: leave the window released/closed.
          if (this.mainWin && !this.mainWin.isDestroyed() && !this.mainWin.isVisible()) {
            this.mainWin.show()
          }
        } else if (windowReleasedForMemory || !this.mainWin || this.mainWin.isDestroyed()) {
          // The last game ended and the window had been released: recreate it
          // (same flow as the tray's "show launcher" so the last route and
          // selected instance are restored).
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
