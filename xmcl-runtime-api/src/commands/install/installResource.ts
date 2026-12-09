import { z } from 'zod'
import type { CommandContext } from '../types'
import type { MarketRef } from '../types'
import type { ServiceKey } from '../../services/Service'
import type { InstanceResourcesService } from '../../services/InstanceResourcesService'
import { MarketRefSchema, parseMarketRef } from '../marketRef'
import { MarketType } from '../../entities/market'
import { InstanceInstallServiceKey } from '../../services/InstanceInstallService'

export const MarketRefInputSchema = z.union([
  z.string().min(1).transform((s) => parseMarketRef(s)),
  MarketRefSchema,
])

export async function installResource(
  ctx: CommandContext,
  serviceKey: ServiceKey<InstanceResourcesService>,
  instancePath: string,
  ref: MarketRef,
): Promise<string[]> {
  let files
  switch (ref.source) {
    case 'modrinth':
      files = await ctx.call(serviceKey, 'resolveFromMarket', {
        market: MarketType.Modrinth,
        version: { versionId: ref.version ?? '' },
        instancePath,
      })
      break
    case 'curseforge':
      files = await ctx.call(serviceKey, 'resolveFromMarket', {
        market: MarketType.CurseForge,
        file: { fileId: ref.file ?? 0 },
        instancePath,
      })
      break
    case 'file':
      files = await ctx.call(serviceKey, 'resolveFiles', { path: instancePath, files: [ref.path] })
      break
    case 'url':
      throw new Error('Installing from a URL is not supported via CLI yet — download the file and pass the local path.')
  }
  await ctx.call(InstanceInstallServiceKey, 'stageInstanceFiles', { path: instancePath, oldFiles: [], files })
  return files.map(file => file.path)
}

export function assertInstallable(ref: MarketRef): void {
  if (ref.source === 'modrinth' && !ref.version) {
    throw new Error(`Missing version for modrinth:${ref.project}. Use modrinth:${ref.project}@<versionId>.`)
  }
  if (ref.source === 'curseforge' && !ref.file) {
    throw new Error(`Missing fileId for curseforge:${ref.project}. Use curseforge:${ref.project}/<fileId>.`)
  }
}
