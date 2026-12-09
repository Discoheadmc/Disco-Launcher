import { Mutex } from 'async-mutex'
import { LauncherApp } from './LauncherApp'

export default class MutexManager {
  private all: Record<string, Mutex> = {}

  constructor(private app: LauncherApp) {
  }

  of(resourcePath: string) {
    if (!this.all[resourcePath]) {
      this.all[resourcePath] = new Mutex()
    }
    return this.all[resourcePath]
  }
}
