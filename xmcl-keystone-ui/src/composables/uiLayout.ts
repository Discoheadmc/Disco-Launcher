import { injection } from '@/util/inject'
import { InjectionKey } from 'vue'

export function useInFocusMode() {
  return injection(kInFocusMode)
}
export const kInFocusMode: InjectionKey<Ref<boolean>> = Symbol('InFocusMode')
