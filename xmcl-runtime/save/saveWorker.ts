import { InjectionKey } from '~/app'
import type { RenderedRegion } from './region'

export const kSaveWorker: InjectionKey<SaveWorker> = Symbol('SaveWorker')

export interface SaveWorker {
  renderSaveRegion(savePath: string, dimension: string, regionX: number, regionZ: number, maxHeight?: number): Promise<RenderedRegion>
}
