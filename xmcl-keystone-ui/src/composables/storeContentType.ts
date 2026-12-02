import { CurseforgeBuiltinClassId } from '@/composables/curseforge'

export type StoreContentType = 'modpack' | 'mod' | 'resourcepack'

export const STORE_CONTENT_TYPES: readonly StoreContentType[] = ['modpack', 'mod', 'resourcepack'] as const

export function isStoreContentType(value: string | undefined | null): value is StoreContentType {
  return value === 'modpack' || value === 'mod' || value === 'resourcepack'
}

export function normalizeStoreContentType(value: string | undefined | null): StoreContentType {
  return isStoreContentType(value) ? value : 'modpack'
}

export function getModrinthProjectType(type: StoreContentType): string {
  return type
}

export function getCurseforgeClassId(type: StoreContentType): CurseforgeBuiltinClassId {
  switch (type) {
    case 'mod': return CurseforgeBuiltinClassId.mod
    case 'resourcepack': return CurseforgeBuiltinClassId.resourcePack
    default: return CurseforgeBuiltinClassId.modpack
  }
}

export function getCurseforgeCategoryParentId(type: StoreContentType): number {
  return getCurseforgeClassId(type)
}
