import type { InstanceFile } from '@xmcl/instance'
import { ResourceDomain, ResourceMetadata } from '@xmcl/resource'
import { InstallMarketOptions, } from '@xmcl/runtime-api'
import { InjectionKey } from '~/app'

export const kMarketProvider: InjectionKey<MarketProvider> = Symbol('MarketProvider')

export type InstallMarketDirectoryOptions = InstallMarketOptions & {
  directory: string
}

export type InstallMarketInstanceOptions = InstallMarketOptions & {
  instancePath: string
  domain: ResourceDomain
}

export type InstallResult = {
  path: string
  uris: string[]
  metadata: ResourceMetadata
}

export interface MarketProvider {
  resolveInstanceFiles(options: InstallMarketInstanceOptions): Promise<InstanceFile[]>
  installFile(options: InstallMarketDirectoryOptions): Promise<InstallResult[]>
  installInstanceFile(options: InstallMarketInstanceOptions): Promise<InstallResult[]>
}
