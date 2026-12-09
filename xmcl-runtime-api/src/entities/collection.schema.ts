import { z } from 'zod'

export const CURRENT_COLLECTION_SCHEMA_VERSION = 1

export const CollectionProviderSchema = z.enum(['modrinth', 'curseforge'])
export type CollectionProvider = z.infer<typeof CollectionProviderSchema>

export const CollectionContentTypeSchema = z.enum(['mods', 'resourcepacks', 'shaderpacks'])
export type CollectionContentType = z.infer<typeof CollectionContentTypeSchema>

export const CollectionEntrySchema = z.object({
  provider: CollectionProviderSchema,
  projectId: z.string().min(1),
})
export type CollectionEntry = z.infer<typeof CollectionEntrySchema>

export const LocalCollectionSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string().optional(),
  createdAt: z.number().catch(() => Date.now()),
  updatedAt: z.number().catch(() => Date.now()),
  mods: z.array(CollectionEntrySchema).catch([]),
  resourcepacks: z.array(CollectionEntrySchema).catch([]),
  shaderpacks: z.array(CollectionEntrySchema).catch([]),
})
export type LocalCollection = z.infer<typeof LocalCollectionSchema>

export const CollectionsFileSchema = z.object({
  schemaVersion: z.number(),
  collections: z.array(LocalCollectionSchema).catch([]),
})
export type CollectionsFile = z.infer<typeof CollectionsFileSchema>

export function dedupeCollectionEntries(entries: CollectionEntry[]): CollectionEntry[] {
  const seen = new Set<string>()
  const result: CollectionEntry[] = []
  for (const entry of entries) {
    const key = `${entry.provider}:${entry.projectId}`
    if (seen.has(key)) continue
    seen.add(key)
    result.push({ provider: entry.provider, projectId: entry.projectId })
  }
  return result
}

export function isSameCollectionEntry(a: CollectionEntry, b: CollectionEntry): boolean {
  return a.provider === b.provider && a.projectId === b.projectId
}
