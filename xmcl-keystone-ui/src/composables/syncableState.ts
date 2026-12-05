import { SharedState } from '@xmcl/runtime-api'
import { onScopeDispose, ref, shallowRef, triggerRef, watchEffect } from 'vue'

export type Handler<T> = { [k in keyof T]?: T[k] }

const revalidators = new Set<() => Promise<void>>()
const revalidateAll = () => {
  for (const revalidate of revalidators) void revalidate()
}

function registerRevalidator(revalidate: () => Promise<void>) {
  if (revalidators.size === 0) {
    document.addEventListener('visibilitychange', revalidateAll)
    window.addEventListener('focus', revalidateAll)
  }
  revalidators.add(revalidate)
  onScopeDispose(() => {
    revalidators.delete(revalidate)
    if (revalidators.size === 0) {
      document.removeEventListener('visibilitychange', revalidateAll)
      window.removeEventListener('focus', revalidateAll)
    }
  })
}

export function useState<T extends object>(fetcher: (abortSignal: AbortSignal) => Promise<SharedState<T>> | undefined,
  Type: { prototype: Handler<T>; new(): T }) {
  const isValidating = ref(false)

  const state = shallowRef<SharedState<T> | undefined>()
  const error = ref(undefined as any)
  let controller: AbortController | undefined
  const onMutation = (data: any) => (mutation: string, payload: any) => {
    ((Type.prototype as any)?.[mutation] as Function)?.call(data, payload)
    triggerRef(state)
  }
  const onStateValidating = (data: any) => (v: number) => {
    if (data === state.value) {
      isValidating.value = v > 0
    }
  }

  const mutate = async (onCleanup?: (abort: () => void) => void) => {
    controller?.abort()
    const abortController = new AbortController()
    controller = abortController
    const { signal } = abortController
    let data: SharedState<T> | undefined
    let released = false
    const unref = () => {
      if (data && !released) {
        released = true
        data.unref()
      }
    }
    onCleanup?.(() => {
      abortController.abort()
      unref()
    })

    try {
      isValidating.value = true
      error.value = undefined
      state.value = undefined
      data = await fetcher(signal)
      if (!data || signal.aborted) {
        unref()
        return
      }

      let proto = Type.prototype as any
      while (proto && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
          if (key === 'constructor') continue
          if ((data as any)[key]) continue
          if (typeof proto[key] === 'function') {
            (data as any)[key] = (...args: any[]) => (data as any).commit(key, ...args)
          }
        }
        proto = Object.getPrototypeOf(proto)
      }

      const func = onMutation(data)
      data.subscribeAll(func)

      const validFunc = onStateValidating(data)
      // @ts-ignore
      data.subscribe('state-validating', validFunc)

      abortController.signal.addEventListener('abort', () => {
        data?.unsubscribeAll(func)
        // @ts-ignore
        data?.unsubscribe('state-validating', validFunc)
        unref()
      })

      state.value = data
    } catch (e) {
      if (signal.aborted) { return }
      error.value = e
      state.value = undefined
      if (import.meta.env.DEV) console.error(e)
    } finally {
      isValidating.value = false
    }
  }
  watchEffect(mutate)
  const revalidateCall = async () => {
    if (isValidating.value) return
    await state.value?.revalidate()
  }
  registerRevalidator(revalidateCall)
  return {
    isValidating,
    state,
    error,
    revalidate: revalidateCall,
  }
}
