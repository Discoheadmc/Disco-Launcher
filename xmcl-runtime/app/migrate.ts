import {
  chmod,
  copyFile,
  ensureDir,
  lstat,
  readdir,
  readlink,
  remove,
  rename,
  rmdir,
  symlink,
  utimes,
  writeFile,
} from 'fs-extra'
import { join, resolve } from 'path'
import type { Logger } from '~/infra'
import type { LauncherApp } from './LauncherApp'
import { isSystemError } from '@xmcl/utils'
import type { MigrationProgress } from '@xmcl/runtime-api'

type MigrationLogger = Pick<Logger, 'log' | 'warn'>
type MigrationApp = Pick<LauncherApp, 'appDataPath'> & {
  controller: Pick<
    LauncherApp['controller'],
    'startMigrate' | 'handle' | 'broadcast' | 'endMigrate'
  >
}

type OnCopied = (bytes: number, file: string) => void

async function move(from: string, to: string, onCopied?: OnCopied) {
  const fromStat = await lstat(from).catch(() => undefined)
  if (!fromStat) return

  if (fromStat.isSymbolicLink()) {
    const target = await readlink(from).catch(() => null)
    if (target) {
      await remove(to).catch(() => {})
      await symlink(target, to).catch(() => {})
    }
    await remove(from).catch(() => {})
    return
  }

  const toStat = await lstat(to).catch(() => undefined)

  if (fromStat.isDirectory() && toStat?.isDirectory()) {
    const children = await readdir(from)
    for (const child of children) {
      await move(join(from, child), join(to, child), onCopied)
    }
    await rmdir(from).catch(() => {})
    return
  }

  try {
    if (toStat && !fromStat.isDirectory()) {
      await remove(to)
    }
    await rename(from, to)
  } catch (e) {
    if (isSystemError(e) && e.code === 'EXDEV') {
      if (fromStat.isDirectory()) {
        await ensureDir(to)
        const children = await readdir(from)
        for (const child of children) {
          await move(join(from, child), join(to, child), onCopied)
        }
        await rmdir(from).catch(() => {})
      } else {
        await copyFile(from, to)
        await chmod(to, fromStat.mode).catch(() => {})
        await utimes(to, fromStat.atime, fromStat.mtime).catch(() => {})
        await remove(from)
        onCopied?.(fromStat.size, to)
      }
    } else {
      throw e
    }
  }
}

async function computeSize(path: string): Promise<{ bytes: number; files: number }> {
  const s = await lstat(path).catch(() => undefined)
  if (!s) return { bytes: 0, files: 0 }
  if (s.isSymbolicLink()) return { bytes: 0, files: 1 }
  if (s.isDirectory()) {
    const children = await readdir(path)
    let bytes = 0
    let files = 0
    for (const child of children) {
      const r = await computeSize(join(path, child))
      bytes += r.bytes
      files += r.files
    }
    return { bytes, files }
  }
  return { bytes: s.size, files: 1 }
}

export interface CompletedMigrationTelemetry {
  traceparent?: string
  startTime: number
  endTime: number
  outcome: 'success' | 'error'
  copiedBytes: number
  copiedFiles: number
  error?: { name: string; message: string; stack?: string }
}

let completedMigrationTelemetry: CompletedMigrationTelemetry | undefined

export function takeCompletedMigrationTelemetry() {
  const telemetry = completedMigrationTelemetry
  completedMigrationTelemetry = undefined
  return telemetry
}

export async function handleMigrateRoot(
  source: string,
  logger: MigrationLogger,
  app: MigrationApp,
) {
  const migrateIndex = process.argv.lastIndexOf('--migrate')
  const destination = process.argv[migrateIndex + 1]
  if (migrateIndex === -1 || !destination) {
    return source
  }
  if (resolve(source) === resolve(destination)) {
    return source
  }
  const traceparentIndex = process.argv.lastIndexOf('--migration-traceparent')
  const traceparent = traceparentIndex === -1 ? undefined : process.argv[traceparentIndex + 1]
  const startTime = Date.now()
  const candidates = [
    'assets',
    'instances',
    'jre',
    'libraries',
    'labymod-neo',
    'modpacks',
    'mods',
    'resourcepacks',
    'saves',
    'shaderpacks',
    'versions',
    'authlib-injection.json',
    'ely-authlib.json',
    'launcher_profiles.json',
    'options.txt',
    'servers.dat',
  ]
  const finished = [] as Array<{ from: string; to: string }>
  const state: MigrationProgress = {
    from: source,
    to: destination,
    file: '',
    copiedBytes: 0,
    totalBytes: 0,
    copiedFiles: 0,
    totalFiles: 0,
    phase: 'scanning',
  }
  try {
    logger.log(`Try to use rename to migrate the files: ${source} -> ${destination}`)

    Promise.resolve(app.controller.startMigrate()).catch((e) => {
      logger.warn('Failed to show the migration window', e)
    })
    await ensureDir(destination)

    app.controller.handle('migration-get-progress', () => ({ ...state }))

    let lastBroadcast = 0
    const broadcast = (force = false) => {
      const now = Date.now()
      if (!force && now - lastBroadcast < 64) return
      lastBroadcast = now
      app.controller.broadcast('migration-event', { event: 'progress', payload: { ...state } })
    }

    const files = await readdir(source).then((files) =>
      files.filter((file) => candidates.includes(file)),
    )

    const sizes = new Map<string, { bytes: number; files: number }>()
    for (const file of files) {
      const size = await computeSize(join(source, file))
      sizes.set(file, size)
      state.totalBytes += size.bytes
      state.totalFiles += size.files
    }
    broadcast(true)

    state.phase = 'migrating'
    for (const file of files) {
      const from = join(source, file)
      const to = join(destination, file)
      const size = sizes.get(file)!
      const baseBytes = state.copiedBytes
      const baseFiles = state.copiedFiles
      state.file = from
      broadcast(true)
      try {
        logger.log(`Move ${from} -> ${to}`)
        await move(from, to, (bytes, copiedFile) => {
          state.copiedBytes += bytes
          state.copiedFiles += 1
          state.file = copiedFile
          broadcast()
        })
        finished.push({ from, to })
        state.copiedBytes = Math.max(state.copiedBytes, baseBytes + size.bytes)
        state.copiedFiles = Math.max(state.copiedFiles, baseFiles + size.files)
        broadcast(true)
      } catch (e) {
        logger.warn(`Fail to move ${from} -> ${to}`, e)
        app.controller.broadcast('migration-event', {
          event: 'error',
          payload: { file: from, error: e },
        })
        throw e
      }
    }

    state.phase = 'done'
    state.file = ''
    broadcast(true)

    await writeFile(join(app.appDataPath, 'root'), destination)
    completedMigrationTelemetry = {
      traceparent,
      startTime,
      endTime: Date.now(),
      outcome: 'success',
      copiedBytes: state.copiedBytes,
      copiedFiles: state.copiedFiles,
    }
    await app.controller.endMigrate({
      from: source,
      to: destination,
    })
    return destination
  } catch (e) {
    completedMigrationTelemetry = {
      traceparent,
      startTime,
      endTime: Date.now(),
      outcome: 'error',
      copiedBytes: state.copiedBytes,
      copiedFiles: state.copiedFiles,
      error: {
        name: e instanceof Error ? e.name : 'Error',
        message: e instanceof Error ? e.message : String(e),
        stack: e instanceof Error ? e.stack : undefined,
      },
    }
    logger.warn(`Fail to migrate, rollback`, e)
    for (const { from, to } of finished) {
      try {
        logger.log(`Rollback ${to} -> ${from}`)
        await move(to, from)
      } catch (e) {
        logger.warn(`Fail to rollback ${to} -> ${from}`, e)
      }
    }
    await app.controller.endMigrate()
    return source
  }
}
