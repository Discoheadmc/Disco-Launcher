import { Client, type SetActivity } from '@xmcl/discord-rpc'
import { type PresenceService as IPresenceService, type SharedState, PresenceServiceKey, Settings } from '@xmcl/runtime-api'
import { LAUNCHER_NAME } from '~/constant'
import { Inject, LauncherAppKey } from '~/app'
import { AbstractService, ExposeServiceKey } from '~/service'
import { kSettings } from '~/settings'
import { LauncherApp } from '../app/LauncherApp'
import { LaunchService } from '../launch/LaunchService'

const PRESENCE_DETAILS = LAUNCHER_NAME
const PRESENCE_LARGE_IMAGE = 'dark_512'

const presenceDebounce = {
  timer: null as ReturnType<typeof setTimeout> | null,
  pendingActivity: null as string | null,
}

@ExposeServiceKey(PresenceServiceKey)
export class PresenceService extends AbstractService implements IPresenceService {
  private discord: Client
  private current: SetActivity = {
  }
  private runningGameCount = 0

  constructor(@Inject(LauncherAppKey) app: LauncherApp,
    @Inject(kSettings) private settings: SharedState<Settings>,
    @Inject(LaunchService) launchService: LaunchService,
  ) {
    super(app, async () => {
      if (settings.discordPresence) {
        try {
          await this.discord.connect()
        } catch (e) {
        }
      }
    })

    this.discord = new Client({
      clientId: '1553202858348773406',
    })

    settings.subscribe('discordPresenceSet', async (state) => {
      if (state) {
        await this.discord.connect().catch((e: any) => {
          this.warn('Fail to connect to discord. %o', e)
        })
      } else {
        await this.discord.destroy()
      }
    })

    launchService.on('minecraft-exit', () => {
      this.runningGameCount = Math.max(0, this.runningGameCount - 1)
      this.log(`Game exited, re-enabling Discord presence updates if no games running (running games: ${this.runningGameCount})`)
    })

    this.discord = new Client({
      clientId: '1553202858348773406',
    })

    settings.subscribe('discordPresenceSet', async (state) => {
      if (state) {
        await this.discord.connect().catch((e: any) => {
          this.warn('Fail to connect to discord. %o', e)
        })
      } else {
        await this.discord.destroy()
      }
    })

    launchService.on('minecraft-start', () => {
      this.runningGameCount++
      this.log(`Game started, disabling Discord presence updates (running games: ${this.runningGameCount})`)
      if (this.runningGameCount === 1 && this.discord.isConnected) {
        this.discord.user?.clearActivity().catch((e: any) => {
          this.warn('Fail to clear discord presence. %o', e)
        })
      }
    })

    launchService.on('minecraft-exit', () => {
      this.runningGameCount = Math.max(0, this.runningGameCount - 1)
      this.log(`Game exited, re-enabling Discord presence updates if no games running (running games: ${this.runningGameCount})`)
    })

  }

  async setActivity(activity: string): Promise<void> {
    if (!this.settings.discordPresence) {
      return
    }
    if (this.runningGameCount > 0) {
      this.log('Game is running, skipping Discord presence update')
      return
    }
    presenceDebounce.pendingActivity = activity
    if (presenceDebounce.timer) clearTimeout(presenceDebounce.timer)
    presenceDebounce.timer = setTimeout(async () => {
      presenceDebounce.timer = null
      const pending = presenceDebounce.pendingActivity
      if (!pending) return
      presenceDebounce.pendingActivity = null
      if (!this.discord.isConnected) {
        try {
          await this.discord.connect()
        } catch (e) {
          return
        }
      }
      const param = this.current
      this.current.largeImageKey = PRESENCE_LARGE_IMAGE
      this.current.largeImageText = LAUNCHER_NAME
      this.current.startTimestamp = Date.now()
      this.current.details = PRESENCE_DETAILS
      this.current.state = pending
      await this.discord.user?.setActivity(param).catch((e: any) => {
        this.warn('Fail to set discord presence. %o', e)
      })
    }, 500)
  }
}
