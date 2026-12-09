import type { InjectionKey } from '../app'
import type { BackendCommandHost } from './BackendCommandHost'

export const kCommandHost: InjectionKey<BackendCommandHost> = Symbol('CommandHost')
