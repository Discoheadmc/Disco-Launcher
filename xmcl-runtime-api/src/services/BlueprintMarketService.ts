import { ServiceKey } from './Service'

export type BlueprintMarketProvider = 'mcschematic' | 'cms' | 'minecraft-schematics'

export interface BlueprintMarketSearchOptions {
  provider: BlueprintMarketProvider
  keyword?: string
  page?: number
  sort?: string
}

export interface BlueprintMarketItem {
  id: string
  provider: BlueprintMarketProvider
  title: string
  author?: string
  authorAvatar?: string
  description?: string
  icon?: string
  size?: string
  downloadCount?: number
  tags?: string[]
  uploadTime?: string
  fileType?: string
  pageUrl?: string
  installable: boolean
}

export interface BlueprintMarketSearchResult {
  items: BlueprintMarketItem[]
  page: number
  hasMore: boolean
}

export interface BlueprintMarketInstallOptions {
  instancePath: string
  item: BlueprintMarketItem
}

export interface BlueprintMarketService {
  search(options: BlueprintMarketSearchOptions): Promise<BlueprintMarketSearchResult>
  install(options: BlueprintMarketInstallOptions): Promise<string>
}

export const BlueprintMarketServiceKey: ServiceKey<BlueprintMarketService> = 'BlueprintMarketService'
