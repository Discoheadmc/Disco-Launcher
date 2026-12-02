import { LaunchOption as ResolvedLaunchOptions, ResolvedVersion, ServerOptions, ResolvedServerVersion } from '@xmcl/core'
import { LaunchOptions } from '@xmcl/runtime-api'

export interface ServerRunContext {
  side: 'server'
  version: ResolvedServerVersion
  options: ServerOptions
}

export interface ClientRunContext {
  side: 'client'
  version: ResolvedVersion
  options: ResolvedLaunchOptions
}

export interface LaunchMetadata {
  elyByAuthlibReplaced?: boolean
  elyByAuthlibExact?: boolean
  elyByMinecraftVersion?: string
}

export interface LaunchMiddleware {
  name: string
  onBeforeLaunch(input: LaunchOptions, payload: ServerRunContext | ClientRunContext, context: Record<string, any>): Promise<void>
  onAfterLaunch?(result: {
    code: number
    signal: string
    crashReport: string
    crashReportLocation: string
    errorLog: string
  }, input: LaunchOptions, payload: ServerRunContext | ClientRunContext, context: Record<string, any>): void
}
