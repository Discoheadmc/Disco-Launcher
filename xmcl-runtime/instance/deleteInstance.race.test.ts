import { describe, it, expect } from 'vitest'
import { Mutex } from 'async-mutex'

describe('deleteInstance / #install lock handshake', () => {
  type RemoveHandler = () => Promise<void> | void
  const makeRemoveRegistry = () => {
    const handlers: RemoveHandler[] = []
    return {
      register: (h: RemoveHandler) => {
        handlers.push(h)
        return () => {
          const i = handlers.indexOf(h)
          if (i >= 0) handlers.splice(i, 1)
        }
      },
      snapshot: () => handlers.slice(),
    }
  }

  it('delete waits for an active install to release before rm', async () => {
    const lock = new Mutex()
    const events: string[] = []

    const installDone = lock.runExclusive(async () => {
      events.push('install:start')
      await new Promise((r) => setTimeout(r, 30))
      events.push('install:end')
    })

    await new Promise((r) => setTimeout(r, 5))

    lock.cancel()
    const deleteDone = lock.runExclusive(async () => {
      events.push('delete:rm')
    })

    await Promise.all([installDone, deleteDone])
    expect(events).toEqual(['install:start', 'install:end', 'delete:rm'])
  })

  it('delete aborts an active install via remove handler and waits for graceful release', async () => {
    const lock = new Mutex()
    const registry = makeRemoveRegistry()
    const events: string[] = []

    const installAbort = new AbortController()
    const installDone = (async () => {
      const unregister = registry.register(() => installAbort.abort())
      try {
        await lock.runExclusive(async () => {
          events.push('install:locked')
          for (let i = 0; i < 50; i++) {
            installAbort.signal.throwIfAborted()
            await new Promise((r) => setTimeout(r, 5))
          }
          events.push('install:completed')
        })
      } finally {
        unregister()
      }
    })().catch((e) => {
      events.push(`install:threw:${(e as Error).name}`)
    })

    await new Promise((r) => setTimeout(r, 10))

    lock.cancel()
    const handlerPromises = registry.snapshot().map((fn) => {
      try { return Promise.resolve(fn()) } catch (e) { return Promise.reject(e) }
    })
    const deleteDone = lock.runExclusive(async () => {
      await Promise.allSettled(handlerPromises)
      events.push('delete:rm')
    })

    await Promise.all([installDone, deleteDone])

    expect(events).toContain('install:locked')
    expect(events).toContain('install:threw:AbortError')
    expect(events).not.toContain('install:completed')
    expect(events.indexOf('delete:rm')).toBeGreaterThan(events.indexOf('install:threw:AbortError'))
  })

  it('delete cancels a pending install that has not yet acquired the lock', async () => {
    const lock = new Mutex()
    const events: string[] = []

    const installA = lock.runExclusive(async () => {
      events.push('A:locked')
      await new Promise((r) => setTimeout(r, 20))
    })

    await new Promise((r) => setTimeout(r, 5))

    const installB = lock.runExclusive(async () => {
      events.push('B:locked')
    }).catch((e: Error) => {
      events.push(`B:cancelled:${e.message}`)
    })

    await new Promise((r) => setTimeout(r, 5))

    lock.cancel()
    const deleteDone = lock.runExclusive(async () => {
      events.push('delete:rm')
    })

    await Promise.all([installA, installB, deleteDone])

    expect(events).toContain('A:locked')
    expect(events).toContain('B:cancelled:request for lock canceled')
    expect(events).not.toContain('B:locked')
    expect(events).toContain('delete:rm')
  })

  it('a buggy remove handler does not block deletion (allSettled semantics)', async () => {
    const lock = new Mutex()
    const registry = makeRemoveRegistry()
    const events: string[] = []

    registry.register(() => { throw new Error('handler bug') })
    registry.register(async () => { throw new Error('async handler bug') })

    lock.cancel()
    const handlerPromises = registry.snapshot().map((fn) => {
      try { return Promise.resolve(fn()) } catch (e) { return Promise.reject(e) }
    })
    await lock.runExclusive(async () => {
      await Promise.allSettled(handlerPromises)
      events.push('delete:rm')
    })

    expect(events).toEqual(['delete:rm'])
  })
})

describe('install catch must preserve original error', () => {
  async function installCatchHelper(args: {
    prepare: () => Promise<void>
    writePartial: () => Promise<void>
  }): Promise<void> {
    try {
      await args.prepare()
    } catch (e) {
      await args.writePartial().catch(() => { /* swallowed */ })
      throw e
    }
  }

  it('preserves the prepareInstallFiles error when writeJson also fails', async () => {
    const original = Object.assign(new Error('download failed: sha1 mismatch'), {
      name: 'ChecksumNotMatchError',
    })

    let caught: any
    try {
      await installCatchHelper({
        prepare: async () => { throw original },
        writePartial: async () => {
          const ioErr: any = new Error("ENOENT: no such file or directory, open '.install-profile'")
          ioErr.code = 'ENOENT'
          throw ioErr
        },
      })
    } catch (e) {
      caught = e
    }

    expect(caught).toBe(original)
    expect(caught.name).toBe('ChecksumNotMatchError')
  })

  it('still propagates the prepareInstallFiles error when writeJson succeeds', async () => {
    const original = new Error('zip stream closed')
    original.name = 'ZipFileClosed'

    let caught: any
    try {
      await installCatchHelper({
        prepare: async () => { throw original },
        writePartial: async () => { /* ok */ },
      })
    } catch (e) {
      caught = e
    }
    expect(caught).toBe(original)
  })
})
