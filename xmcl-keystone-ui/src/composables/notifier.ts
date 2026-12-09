import { inject, InjectionKey, provide, Ref, ref } from 'vue'

export type Level = 'success' | 'info' | 'warning' | 'error'
export const kNotificationQueue: InjectionKey<Ref<Array<LocalNotification>>> = Symbol('NotifierQueue')

export interface LocalNotification {
  level?: Level
  icon?: string
  title: string
  body?: string
  key?: string | null
  count?: number
  more?(): void
  operations?: Array<{
    text: string
    icon?: string
    color?: string
    handler(): void
  }>
}
export type Notify = (notification: LocalNotification) => void
export type SubscribeOptions = {
  level: Level | ((err?: any, result?: any) => Level)
  title: string | ((err?: any, result?: any) => string)
}

export function useNotificationQueue() {
  return ref([] as LocalNotification[])
}

const MAX_QUEUE_LENGTH = 50

export function getNotificationKey(n: LocalNotification): string | null {
  if (n.key === null) return null
  return n.key ?? `${n.level ?? ''}|${n.title}|${n.body ?? ''}`
}

export function useNotifier(queue = inject(kNotificationQueue)) {
  if (!queue) throw new Error('Cannot init notifier hook!')

  const notify: Notify = (not) => {
    const key = getNotificationKey(not)
    if (key !== null) {
      const existing = queue.value.find((e) => getNotificationKey(e) === key)
      if (existing) {
        existing.count = (existing.count ?? 1) + 1
        return
      }
    }
    if (queue.value.length >= MAX_QUEUE_LENGTH) {
      queue.value.shift()
    }
    queue.value.push({ ...not, count: 1 })
  }

  const subscribeTask = <T>(promise: Promise<T>, title: string, more?: () => void) => {
    promise.then(() => {
      notify({ level: 'success', title, more })
    }, () => {
      notify({ level: 'error', title, more })
    })
  }

  const watcherTask = <T>(
    func: () => Promise<T>,
    title: string,
    more?: () => void,
  ) => () => subscribeTask(func(), title, more)

  return {
    notify,
    subscribeTask,
    watcherTask,
  }
}
