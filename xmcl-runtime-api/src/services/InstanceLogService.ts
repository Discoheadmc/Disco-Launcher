import { ServiceKey } from './Service'

export type LaunchEvidenceAvailability = 'available' | 'absent' | 'ambiguous'

export interface LaunchHistoryRecord {
  launchId: string
  operationId: string
  pid: number
  side: 'client' | 'server'
  version: string
  minecraft: string
  state: 'running' | 'exited'
  startedAt: number
  readyAt?: number
  endedAt?: number
  exitCode?: number
  signal?: string
  crashed?: boolean
  evidence: {
    gameLog: LaunchEvidenceAvailability
    debugLog: LaunchEvidenceAvailability
    crashReport: LaunchEvidenceAvailability
    launcherOutput: LaunchEvidenceAvailability
  }
}

export interface InstanceLogService {
  listLaunches(instancePath: string): Promise<LaunchHistoryRecord[]>
  getLaunch(instancePath: string, launchId: string): Promise<LaunchHistoryRecord | undefined>
  getLaunchEvidence(instancePath: string, launchId: string, name: 'game.log' | 'debug.log' | 'crash-report.txt' | 'launcher-output.log'): Promise<string>
  findLaunchByCrashReport(instancePath: string, name: string): Promise<LaunchHistoryRecord | undefined>
  listLogs(instancePath: string): Promise<string[]>
  removeLog(instancePath: string, name: string): Promise<void>
  getLogContent(instancePath: string, name: string): Promise<string>
  listServerLogs(instancePath: string): Promise<string[]>
  removeServerLog(instancePath: string, name: string): Promise<void>
  getServerLogContent(instancePath: string, name: string): Promise<string>
  showServerLog(instancePath: string, name: string): void
  listCrashReports(instancePath: string): Promise<string[]>
  removeCrashReport(instancePath: string, name: string): Promise<void>
  getCrashReportContent(instancePath: string, name: string): Promise<string>
  showLog(instancePath: string, name: string): void
  showCrash(instancePath: string, name: string): void
}

export const InstanceLogServiceKey: ServiceKey<InstanceLogService> = 'InstanceLogService'
