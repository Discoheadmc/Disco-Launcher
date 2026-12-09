import type { InstanceFile } from '@xmcl/instance'
import type { ResourceState } from '@xmcl/resource'
import { Exception, ExceptionBase } from '../entities/exception'
import { InstallMarketOptionWithInstance } from '../entities/market'
import { SharedState } from '../util/SharedState'

export interface UpdateInstanceResourcesOptions {
  files: string[]
  path: string
}
export interface InstanceResourcesService {
  watch(instancePath: string): Promise<SharedState<ResourceState>>
  install(options: UpdateInstanceResourcesOptions): Promise<string[]>
  resolveFiles(options: UpdateInstanceResourcesOptions): Promise<InstanceFile[]>
  uninstall(options: UpdateInstanceResourcesOptions): Promise<void>
  installFromMarket(options: InstallMarketOptionWithInstance): Promise<string[]>
  resolveFromMarket(options: InstallMarketOptionWithInstance): Promise<InstanceFile[]>
  showDirectory(instancePath: string): Promise<void>
  refreshMetadata(instancePath: string): Promise<void>
}

export interface ParseResourceException extends ExceptionBase {
  type: 'parseResourceException'
  code: string
  path: string
}

export type ParseExceptions = ParseResourceException

export class ParseException extends Exception<ParseExceptions> { }

