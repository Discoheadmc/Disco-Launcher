/* eslint-disable no-dupe-class-members */
import { GenericEventEmitter } from './events'
import { ServiceKey } from './services/Service'

interface SyncableEventMap {
  commit: {
    mutation: { payload: any; type: string }
    id: number
  }
}

export interface SyncableStateChannel<T> extends GenericEventEmitter<SyncableEventMap> {}

type ServiceEventMap<T> = T extends GenericEventEmitter<infer Events> ? Events : {}

export type ServiceChannel<T> = {
  readonly key: ServiceKey<T>
  call<M extends keyof T, MT = T[M]>(
    method: M,
    ...payload: MT extends (...args: infer A) => any ? A : never
  ): Promise<MT extends (...args: any) => any ? Awaited<ReturnType<MT>> : never>
  callWithTrace<M extends keyof T, MT = T[M]>(
    traceContext: ServiceCallTraceContext,
    method: M,
    ...payload: MT extends (...args: infer A) => any ? A : never
  ): Promise<MT extends (...args: any) => any ? Awaited<ReturnType<MT>> : never>
} & GenericEventEmitter<SyncableEventMap & ServiceEventMap<T>>

export interface ServiceCallTraceContext {
  traceparent: string
  tracestate?: string
  actionId?: string
  baggage?: string
}

export interface StateMetadata {
  name: string
  constructor: () => object
  methods: [string, (this: any, ...args: any[]) => any][]
  prototype: object
}

export interface ServiceChannels {
  open<T>(serviceKey: ServiceKey<T>): ServiceChannel<T>

  // deref(state: MutableState<any>): void
}
