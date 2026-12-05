import { ServiceKey } from './Service'

export interface SkinTextureQuery {
  authority: string
  profileId: string
  kind: 'skin' | 'cape'
  url: string
  model?: string
}

export interface SkinTextureService {
  getTexture(query: SkinTextureQuery): Promise<string | undefined>
  refreshTexture(query: SkinTextureQuery): Promise<string | undefined>
  refreshAccount(authority: string, profileId: string): Promise<void>
}

export const SkinTextureServiceKey: ServiceKey<SkinTextureService> = 'SkinTextureService'