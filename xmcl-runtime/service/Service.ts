import { createPromiseSignal, PromiseSignal, ServiceKey, SharedState, State } from '@xmcl/runtime-api'
import { join } from 'path'
import { EventEmitter } from 'stream'
import { Logger } from '~/infra'
import { LauncherApp } from '../app/LauncherApp'
import { AnyError } from '@xmcl/utils'

export type ServiceConstructor<T extends AbstractService = AbstractService> = {
  new(...args: any[]): T
}

export type MutexSerializer<T extends AbstractService> = (this: T, ...params: any[]) => string | string[]

type ParamSerializer<T extends AbstractService> = (...params: any[]) => string | undefined

function getServiceSingletonKey<T>(key: ServiceKey<T>, method: keyof T, params?: string) {
  return params ? `${key}.${method as string}(${params})` : `${key}.${method as string}()`
}

export const IGNORE_PARAMS: ParamSerializer<any> = () => ''

export const ALL_PARAMS: ParamSerializer<any> = (...pararms) => JSON.stringify(pararms)

const InstanceSymbol = Symbol('InstanceSymbol')

export function Lock<T extends AbstractService>(key: (string | string[] | MutexSerializer<T>)) {
  return function (target: T, propertyKey: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value as Function
    descriptor.value = function lockDecorated(this: T, ...args: any[]) {
      const keyOrKeys = typeof key === 'function' ? key.call(target, ...args) : key
      const keys = keyOrKeys instanceof Array ? keyOrKeys : [keyOrKeys]
      const promises: Promise<() => void>[] = []
      for (const key of keys) {
        const lock = this.mutex.of(key)
        promises.push(lock.acquire())
      }
      this.log(`Acquire locks: ${keys.join(', ')}`)
      const exec = () => {
        try {
          const result = method.apply(this, args)
          if (result instanceof Promise) {
            return result
          } else {
            return Promise.resolve(result)
          }
        } catch (e) {
          return Promise.reject(e)
        }
      }
      Object.defineProperty(exec, 'name', { value: `${method.name}$Lock$exec` })
      return Promise.all(promises).then((releases) => {
        return exec().finally(() => {
          this.log(`Release locks: ${keys.join(', ')}`)
          releases.forEach(f => f())
        })
      })
    }
    Object.defineProperty(descriptor.value, 'name', { value: `${method.name}$Lock` })
  }
}

export function Singleton<T extends AbstractService>(param: ParamSerializer<T> = IGNORE_PARAMS) {
  return function (target: T, propertyKey: string, descriptor: PropertyDescriptor) {
    if (!Reflect.has(target, InstanceSymbol)) {
      Object.defineProperty(target, InstanceSymbol, { value: {} })
    }
    const method = descriptor.value as Function
    const instances: Record<string, Promise<any> | undefined> = Reflect.get(target, InstanceSymbol) as any
    descriptor.value = function (this: T, ...args: any[]) {
      const exec = () => {
        try {
          const result = method.apply(this, args)
          if (result instanceof Promise) {
            return result
          } else {
            return Promise.resolve(result)
          }
        } catch (e) {
          return Promise.reject(e)
        }
      }
      const serviceKey = getServiceKey(Object.getPrototypeOf(this).constructor)
      Object.defineProperty(exec, 'name', { value: `${method.name}$Singleton$exec` })
      const targetKey = getServiceSingletonKey(serviceKey, propertyKey, param.call(this, ...args))
      const last = instances[targetKey]
      if (last) {
        return last
      } else {
        const startTime = Date.now()
        instances[targetKey] = exec().finally(() => {
          const endTime = Date.now()
          const time = endTime - startTime
          if (time > 1000) {
            this.log(`Release singleton ${targetKey}. Took ${time}ms.`)
          }
          delete instances[targetKey]
        })
        return instances[targetKey]
      }
    }
    Object.defineProperty(descriptor.value, 'name', { value: `${method.name}$Singleton` })
  }
}

export function ExposeServiceKey<T extends Function>(key: ServiceKey<T>) {
  return function (target: T) {
    Reflect.set(target, 'ServiceKey', key)
  }
}

export function getServiceKey<T extends Function>(target: T): ServiceKey<T> & string {
  return Reflect.get(target, 'ServiceKey') as any
}

export abstract class AbstractService extends EventEmitter {
  private initializeSignal: PromiseSignal<void> | undefined
  protected logger: Logger

  constructor(readonly app: LauncherApp, private initializer?: () => Promise<void>) {
    super()
    this.logger = app.getLogger(Object.getPrototypeOf(this).constructor.name)
    this.log = this.logger.log
    this.warn = this.logger.warn
    this.error = this.logger.error
  }

  get mutex() { return this.app.mutex }

  emit(event: string, ...args: any[]): boolean {
    this.app.controller.broadcast('service-event', { service: getServiceKey(Object.getPrototypeOf(this).constructor), event, args })
    return super.emit(event, ...args)
  }

  protected getAppDataPath: (...args: string[]) => string = (...args) => join(this.app.appDataPath, ...args)

  protected getMinecraftPath: (...args: string[]) => string = (...args) => join(this.app.minecraftDataPath, ...args)

  protected get minecraftPath() { return this.app.minecraftDataPath }

  async initialize(): Promise<void> {
    if (!this.initializeSignal) {
      this.initializeSignal = createPromiseSignal()
      if (this.initializer) {
        const startTime = Date.now()
        this.initializeSignal.accept(this.initializer().catch((e) => {
          this.error(new AnyError('ServiceInitializeError', 'Fail to initialize', { cause: e }))
          throw e
        }).finally(() => {
          const endTime = Date.now()
          this.log(`Initialized in ${endTime - startTime}ms.`)
        }))
      } else {
        this.initializeSignal.resolve()
      }
    }
    await this.initializeSignal.promise
  }

  log = (m: any, ...a: any[]) => {
  }

  error = (e: Error) => {
  }

  warn = (m: any, ...a: any[]) => {
  }
}

export abstract class StatefulService<M extends State<M>> extends AbstractService {
  state: SharedState<M>

  constructor(app: LauncherApp, createState: () => SharedState<M>, initializer?: () => Promise<void>) {
    super(app, initializer)
    this.state = createState()
  }
}
