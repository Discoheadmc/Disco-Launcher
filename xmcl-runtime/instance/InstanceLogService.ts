import { InstanceLogServiceKey, type InstanceLogService as IInstanceLogService } from '@xmcl/runtime-api'
import { readFile, unlink } from 'fs-extra'
import { isAbsolute, join } from 'path'
import { Inject, LauncherAppKey } from '~/app'
import { kEncodingWorker, type EncodingWorker } from '~/encoding'
import { AbstractService, ExposeServiceKey, Singleton } from '~/service'
import { LauncherApp } from '../app/LauncherApp'
import { UTF8 } from '../util/encoding'
import { AnyError, isSystemError } from '@xmcl/utils'
import { ENOENT_ERROR, readdirIfPresent } from '../util/fs'
import { gunzip } from '../util/zip'
import { LaunchHistoryStore } from '../launch/LaunchHistoryStore'

@ExposeServiceKey(InstanceLogServiceKey)
export class InstanceLogService extends AbstractService implements IInstanceLogService {
  private launchHistory: LaunchHistoryStore

  constructor(@Inject(LauncherAppKey) app: LauncherApp,
    @Inject(kEncodingWorker) private encoder: EncodingWorker,
  ) {
    super(app)
    this.launchHistory = new LaunchHistoryStore(this.getAppDataPath('launch-history'))
  }

  listLaunches(instancePath: string) {
    return this.launchHistory.list(instancePath)
  }

  getLaunch(instancePath: string, launchId: string) {
    return this.launchHistory.get(instancePath, launchId)
  }

  getLaunchEvidence(instancePath: string, launchId: string, name: 'game.log' | 'debug.log' | 'crash-report.txt' | 'launcher-output.log') {
    return this.launchHistory.readEvidence(instancePath, launchId, name)
  }

  async findLaunchByCrashReport(instancePath: string, name: string) {
    const content = await this.getCrashReportContent(instancePath, name)
    return this.launchHistory.findByCrashReport(instancePath, content)
  }

  @Singleton()
  async listLogs(instancePath: string) {
    const files = await readdirIfPresent(join(instancePath, 'logs'))
    return files.filter(f => f.endsWith('.gz') || f.endsWith('.txt') || f.endsWith('.log'))
  }

  @Singleton()
  async listServerLogs(instancePath: string) {
    const files = await readdirIfPresent(join(instancePath, 'server', 'logs'))
    return files.filter(f => f.endsWith('.gz') || f.endsWith('.txt') || f.endsWith('.log'))
  }

  @Singleton(name => name)
  async removeServerLog(instancePath: string, name: string) {
    const filePath = join(instancePath, 'server', 'logs', name)
    this.log(`Remove server log ${filePath}`)
    await unlink(filePath).catch(() => {})
  }

  @Singleton(name => name)
  async getServerLogContent(instancePath: string, name: string) {
    try {
      const filePath = join(instancePath, 'server', 'logs', name)
      let buf: any = await readFile(filePath)
      if (name.endsWith('.gz')) {
        buf = await gunzip(buf)
      }
      const encoding = await this.encoder.guessEncodingByBuffer(buf as any).catch(e => undefined)
      const result = await this.encoder.decode(buf as any, encoding || UTF8)
      return result
    } catch (e) {
      return ''
    }
  }

  showServerLog(instancePath: string, name: string) {
    const filePath = join(instancePath, 'server', 'logs', name)
    this.app.shell.showItemInFolder(filePath)
  }

  @Singleton(name => name)
  async removeLog(instancePath: string, name: string) {
    const filePath = join(instancePath, 'logs', name)
    this.log(`Remove log ${filePath}`)
    await unlink(filePath).catch(() => {})
  }

  @Singleton(name => name)
  async getLogContent(instancePath: string, name: string) {
    try {
      const filePath = join(instancePath, 'logs', name)
      let buf: any = await readFile(filePath)
      if (name.endsWith('.gz')) {
        buf = await gunzip(buf)
      }
      const encoding = await this.encoder.guessEncodingByBuffer(buf as any).catch(e => undefined)
      const result = await this.encoder.decode(buf as any, encoding || UTF8)
      return result
    } catch (e) {
      return ''
    }
  }

  @Singleton()
  async listCrashReports(instancePath: string) {
    const files = await readdirIfPresent(join(instancePath, 'crash-reports'))
    return files.filter(f => f.endsWith('.gz') || f.endsWith('.txt'))
  }

  @Singleton((name) => name)
  async removeCrashReport(instancePath: string, name: string) {
    const filePath = join(instancePath, 'crash-reports', name)
    this.log(`Remove crash report ${filePath}`)
    try {
      await unlink(filePath)
    } catch (e) {
      if (isSystemError(e) && e.code === ENOENT_ERROR) {
        return
      }
      throw e
    }
  }

  @Singleton((name) => name)
  async getCrashReportContent(instancePath: string, name: string) {
    let filePath: string
    if (isAbsolute(name)) {
      filePath = name
    } else {
      filePath = join(instancePath, 'crash-reports', name)
    }
    try {
      let buf: any = await readFile(filePath.trim())
      if (name.endsWith('.gz')) {
        buf = await gunzip(buf)
      }
      const encoding = await this.encoder.guessEncodingByBuffer(buf as any).catch(() => undefined)
      const result = await this.encoder.decode(buf as any, encoding || UTF8)
      return result
    } catch (e) {
      if (isSystemError(e) && e.code === ENOENT_ERROR) {
        return ''
      }
      this.error(new AnyError('GetCrashContentError', `Fail to get log content "${name}"`, { cause: e }))
      return ''
    }
  }

  showLog(instancePath: string, name: string) {
    const filePath = join(instancePath, 'logs', name)
    this.app.shell.showItemInFolder(filePath)
  }

  showCrash(instancePath: string, name: string) {
    const filePath = join(instancePath, 'crash-reports', name)
    this.app.shell.showItemInFolder(filePath)
  }
}
