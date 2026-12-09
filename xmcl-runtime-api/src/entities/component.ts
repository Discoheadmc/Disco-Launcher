import type { LibraryInfo } from '@xmcl/core'
import type { LiteloaderModMetadata } from '@xmcl/mod-parser'
import { ForgeModCommonMetadata } from './mod'

export interface Component {
  id: string
  deploy: 'library' | 'mod' | 'forge-arg'
}

export interface LibraryComponent extends Component {
  deploy: 'library'
  library: LibraryInfo
}

export interface ForgeModComponent extends Component {
  deploy: 'mod' | 'forge-arg'
  forge: ForgeModCommonMetadata
}

export interface LiteloaderModComponent extends Component {
  deploy: 'mod'
  liteloader: LiteloaderModMetadata
}

export interface FabricModComponent extends Component {
  deploy: 'mod'
  liteloader: FabricModComponent
}

export interface OptifineComponent extends Component {
  deploy: 'mod' | 'library'
}
