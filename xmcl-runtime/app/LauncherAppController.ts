import { InstalledAppManifest } from '@xmcl/runtime-api'
import { Client } from './Client'

export interface LauncherAppController {
  getNativeWindowHandle?(): Buffer | undefined
  openMicrosoftLogin?(authorizationUrl: string, redirectUri: string, signal?: AbortSignal, authAttemptId?: string): Promise<string>
  getLoginSuccessHTML(): string
  requireFocus(): void
  activate(app: InstalledAppManifest, isBootstrap?: boolean): Promise<void>
  handle(channel: string, handler: (event: { sender: Client }, ...args: any[]) => any, once?: boolean): void
  broadcast(channel: string, ...payload: any[]): void
  startMigrate(): void
  endMigrate(result?: { from: string; to: string }): void
}
