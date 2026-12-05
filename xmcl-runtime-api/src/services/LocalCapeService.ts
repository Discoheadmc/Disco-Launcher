import { ServiceKey } from './Service'

export interface LocalCapeState {
  capes: Record<string, string>
}

export interface SetLocalCapeOptions {
  account: string
  source: string
}

export interface LocalCapeService {
  getState(): Promise<LocalCapeState>
  setCape(options: SetLocalCapeOptions): Promise<string>
  removeCape(account: string): Promise<void>
}

export const LocalCapeServiceKey: ServiceKey<LocalCapeService> = 'LocalCapeService'
