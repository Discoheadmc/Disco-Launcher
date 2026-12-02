import { VersionMetadataException } from '@xmcl/runtime-api'
import { ensureDir, readJson, writeJson } from 'fs-extra'
import { dirname } from 'path'
import { z } from 'zod'
import { LauncherApp } from '~/app'
import { Logger } from '~/infra'

export interface VersionMetadataSource<T> {
  url: string
  parse: (response: Response) => Promise<T>
}

interface CacheEntry<T> {
  source: string
  etag?: string
  lastModified?: string
  data: T
}

const cacheEntrySchema = z.object({
  source: z.string(),
  etag: z.string().optional(),
  lastModified: z.string().optional(),
  data: z.unknown(),
})

async function readCache<T>(cachePath: string, schema: z.ZodType<T>): Promise<CacheEntry<T> | undefined> {
  const raw = await readJson(cachePath).catch(() => undefined)
  if (!raw) return undefined
  const envelope = cacheEntrySchema.safeParse(raw)
  if (!envelope.success) return undefined
  const data = schema.safeParse(envelope.data.data)
  if (!data.success) return undefined
  return {
    source: envelope.data.source,
    etag: envelope.data.etag,
    lastModified: envelope.data.lastModified,
    data: data.data,
  }
}

async function writeCache<T>(cachePath: string, entry: CacheEntry<T>) {
  await ensureDir(dirname(cachePath))
  await writeJson(cachePath, entry)
}

type FetchResult<T> =
  | { status: 'fresh'; entry: CacheEntry<T> }
  | { status: 'notModified' }
  | { status: 'failed'; reason: unknown }

async function tryFetch<T>(
  app: LauncherApp,
  source: VersionMetadataSource<T>,
  schema: z.ZodType<T>,
  conditionalHeaders?: Record<string, string>,
): Promise<FetchResult<T>> {
  try {
    const response = await app.fetch(source.url, {
      headers: conditionalHeaders ?? {},
    })
    if (response.status === 304) {
      return { status: 'notModified' }
    }
    if (!response.ok) {
      return { status: 'failed', reason: new Error(`HTTP ${response.status} from ${source.url}`) }
    }
    const data = await source.parse(response)
    const parsed = schema.safeParse(data)
    if (!parsed.success) {
      return { status: 'failed', reason: parsed.error }
    }
    return {
      status: 'fresh',
      entry: {
        source: source.url,
        etag: response.headers.get('etag') ?? undefined,
        lastModified: response.headers.get('last-modified') ?? undefined,
        data: parsed.data,
      },
    }
  } catch (e) {
    return { status: 'failed', reason: e }
  }
}

async function raceSources<T>(
  app: LauncherApp,
  sources: VersionMetadataSource<T>[],
  schema: z.ZodType<T>,
): Promise<{ entry?: CacheEntry<T>; failures: unknown[] }> {
  const failures: unknown[] = []
  const entry = await new Promise<CacheEntry<T> | undefined>((resolve) => {
    let pending = sources.length
    if (pending === 0) {
      resolve(undefined)
      return
    }
    sources.forEach((source) => {
      tryFetch(app, source, schema).then((r) => {
        if (r.status === 'fresh') {
          resolve(r.entry)
          return
        }
        if (r.status === 'failed') failures.push(r.reason)
        pending -= 1
        if (pending === 0) resolve(undefined)
      })
    })
  })
  return { entry, failures }
}

const inflightRevalidations = new Map<string, Promise<void>>()

export interface FetchVersionMetadataOptions<T> {
  app: LauncherApp
  cachePath: string
  schema: z.ZodType<T>
  sources: VersionMetadataSource<T>[]
  logger?: Logger
  force?: boolean
  onFresh?: (data: T) => void
}

export async function fetchVersionMetadata<T>({
  app,
  cachePath,
  schema,
  sources,
  logger,
  force,
  onFresh,
}: FetchVersionMetadataOptions<T>): Promise<T> {
  const cached = await readCache(cachePath, schema)

  if (force) {
    return blockingRefresh({ app, cachePath, schema, sources, logger, cached, onFresh })
  }

  if (cached) {
    scheduleRevalidation({ app, cachePath, schema, sources, logger, cached, onFresh })
    return cached.data
  }

  return blockingRefresh({ app, cachePath, schema, sources, logger, cached, onFresh })
}

async function blockingRefresh<T>(opts: {
  app: LauncherApp
  cachePath: string
  schema: z.ZodType<T>
  sources: VersionMetadataSource<T>[]
  logger?: Logger
  cached?: CacheEntry<T>
  onFresh?: (data: T) => void
}): Promise<T> {
  const { app, cachePath, schema, sources, logger, cached, onFresh } = opts
  if (cached) {
    const preferred = sources.find(s => s.url === cached.source)
    if (preferred) {
      const headers: Record<string, string> = {}
      if (cached.etag) headers['If-None-Match'] = cached.etag
      if (cached.lastModified) headers['If-Modified-Since'] = cached.lastModified
      const r = await tryFetch(app, preferred, schema, headers)
      if (r.status === 'notModified') return cached.data
      if (r.status === 'fresh') {
        await writeCache(cachePath, r.entry).catch(e => logger?.warn(e))
        onFresh?.(r.entry.data)
        return r.entry.data
      }
      logger?.warn(`Conditional fetch failed for ${preferred.url}: ${String(r.reason)}`)
    }
  }

  const { entry, failures } = await raceSources(app, sources, schema)
  if (entry) {
    await writeCache(cachePath, entry).catch(e => logger?.warn(e))
    onFresh?.(entry.data)
    return entry.data
  }
  if (cached) {
    logger?.warn(`All version metadata sources failed for ${cachePath}, returning stale cache`)
    return cached.data
  }
  throw new VersionMetadataException(
    {
      type: 'versionMetadataFetchFailed',
      cachePath,
      sources: sources.map(s => s.url),
    },
    `Failed to fetch version metadata at ${cachePath}`,
    {
      cause: new AggregateError(
        failures.map(f => f instanceof Error ? f : new Error(String(f))),
        `Failed to fetch version metadata at ${cachePath}`,
      ),
    },
  )
}

function scheduleRevalidation<T>(opts: {
  app: LauncherApp
  cachePath: string
  schema: z.ZodType<T>
  sources: VersionMetadataSource<T>[]
  logger?: Logger
  cached: CacheEntry<T>
  onFresh?: (data: T) => void
}) {
  const { cachePath } = opts
  if (inflightRevalidations.has(cachePath)) return
  const task = revalidate(opts).finally(() => {
    inflightRevalidations.delete(cachePath)
  })
  inflightRevalidations.set(cachePath, task)
}

async function revalidate<T>(opts: {
  app: LauncherApp
  cachePath: string
  schema: z.ZodType<T>
  sources: VersionMetadataSource<T>[]
  logger?: Logger
  cached: CacheEntry<T>
  onFresh?: (data: T) => void
}): Promise<void> {
  const { app, cachePath, schema, sources, logger, cached, onFresh } = opts

  const preferred = sources.find(s => s.url === cached.source)
  if (preferred) {
    const headers: Record<string, string> = {}
    if (cached.etag) headers['If-None-Match'] = cached.etag
    if (cached.lastModified) headers['If-Modified-Since'] = cached.lastModified
    const r = await tryFetch(app, preferred, schema, headers)
    if (r.status === 'notModified') return
    if (r.status === 'fresh') {
      await writeCache(cachePath, r.entry).catch(e => logger?.warn(e))
      onFresh?.(r.entry.data)
      return
    }
    logger?.warn(`Background revalidation failed for ${preferred.url}: ${String(r.reason)}`)
  }

  const fallbackSources = preferred ? sources.filter(s => s.url !== preferred.url) : sources
  if (fallbackSources.length === 0) return
  const { entry } = await raceSources(app, fallbackSources, schema)
  if (entry) {
    await writeCache(cachePath, entry).catch(e => logger?.warn(e))
    onFresh?.(entry.data)
  }
}

export function flushRevalidation(cachePath: string): Promise<void> {
  return inflightRevalidations.get(cachePath) ?? Promise.resolve()
}
