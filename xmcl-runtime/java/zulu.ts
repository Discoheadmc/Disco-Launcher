import { selectZuluJRE, type ZuluJRE } from '@xmcl/installer'
import { readJson, writeFile } from 'fs-extra'
import { existsSync } from 'fs'
import { join } from 'path'
import { z } from 'zod'
import { LauncherApp } from '~/app'
import index from './zulu.json'

export { selectZuluJRE, type ZuluJRE } from '@xmcl/installer'

export type ZuluJavaType =
  | 'java-runtime-alpha'
  | 'java-runtime-beta'
  | 'java-runtime-gamma'
  | 'java-runtime-gamma-snapshot'
  | 'java-runtime-delta'
  | 'java-runtime-epsilon'
  | 'jre-legacy'

const ZULU_TYPES = [
  'java-runtime-alpha',
  'java-runtime-beta',
  'java-runtime-gamma',
  'java-runtime-gamma-snapshot',
  'java-runtime-delta',
  'java-runtime-epsilon',
  'jre-legacy',
] as const satisfies readonly ZuluJavaType[]

const zuluJreSchema = z.object({
  features: z.array(z.string()),
  architecture: z.string(),
  os: z.string(),
  sha256: z.string(),
  size: z.number(),
  url: z.string(),
})

const zuluCacheSchema = z
  .object({
    modified: z.string(),
  })
  .catchall(z.array(zuluJreSchema))

type ZuluCache = {
  modified: string
  [k: string]: unknown
}

function isHealthyZuluCache(data: unknown): data is ZuluCache {
  const parsed = zuluCacheSchema.safeParse(data)
  if (!parsed.success) return false
  for (const t of ZULU_TYPES) {
    const arr = (parsed.data as Record<string, unknown>)[t]
    if (!Array.isArray(arr) || arr.length === 0) return false
  }
  return true
}

export async function setupZuluCache(app: LauncherApp) {
  const filePath = join(app.appDataPath, 'zulu.json')
  if (!existsSync(filePath)) {
    await writeFile(filePath, JSON.stringify(index, null, 2))
  }

  const onDisk = await readJson(filePath).catch(() => undefined)
  const content: ZuluCache = isHealthyZuluCache(onDisk) ? onDisk : index

  const response = await app.fetch('https://raw.githubusercontent.com/Voxelum/xmcl-static-resource/refs/heads/main/zulu.json', {
    headers: {
      ['If-Modified-Since']: content.modified,
    },
  })
  if (response.ok) {
    const remote = await response.json().catch(() => undefined)
    if (isHealthyZuluCache(remote)) {
      await writeFile(filePath, JSON.stringify(remote, null, 2))
    }
  }
}

export async function getZuluJRE(app: LauncherApp, type: ZuluJavaType): Promise<ZuluJRE> {
  const zuluCachePath = join(app.appDataPath, 'zulu.json')
  const onDisk = await readJson(zuluCachePath).catch(() => undefined)

  const sources: Array<{ source: 'cache' | 'bundled'; data: ZuluCache }> = []
  if (isHealthyZuluCache(onDisk)) {
    sources.push({ source: 'cache', data: onDisk })
  }
  sources.push({ source: 'bundled', data: index as ZuluCache })

  const tried: string[] = []
  for (const { source, data } of sources) {
    const array = data[type] as ZuluJRE[] | undefined
    const count = Array.isArray(array) ? array.length : 0
    const selected = count > 0 ? selectZuluJRE(array!) : undefined
    tried.push(`${source}=${count}`)
    if (selected) return selected
  }

  throw new Error(
    `No zulu jre found for ${process.platform} ${process.arch} (type=${type}; tried ${tried.join(', ')})`,
  )
}