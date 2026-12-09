import { Mod } from '@xmcl/curseforge'
import { SearchResultHit } from '@xmcl/modrinth'
import { ResourceSourceCurseforge, ResourceSourceModrinth } from '@xmcl/resource'
import { TextComponent } from '@xmcl/text-component'

export interface ProjectEntry<T extends ProjectFile = ProjectFile> {
  id: string
  icon: string
  title: string
  localizedTitle?: string
  description: string
  localizedDescription?: string
  descriptionTextComponent?: TextComponent
  author: string

  unsupported?: boolean

  disabled?: boolean

  downloadCount?: number
  followerCount?: number

  installed: T[]
  curseforge?: Mod
  curseforgeProjectId?: number
  modrinth?: SearchResultHit
  modrinthProjectId?: string
  contentType?: string
  files?: T[]
}

export interface ProjectFile {
  path: string
  version: string
  mtime: number
  enabled: boolean
  modrinth?: ResourceSourceModrinth
  curseforge?: ResourceSourceCurseforge
}
