import type { CollectionContentType, CollectionEntry, LocalCollection } from '../entities/collection.schema'
import type { SharedState } from '../util/SharedState'
import type { ServiceKey } from './Service'

export class LocalCollectionState {
  collections: LocalCollection[] = []
  corrupted = false

  collectionsState(collections: LocalCollection[]) {
    this.collections = collections
  }

  collectionUpsert(collection: LocalCollection) {
    const index = this.collections.findIndex((c) => c.id === collection.id)
    if (index === -1) {
      this.collections = [...this.collections, collection]
    } else {
      const next = this.collections.slice()
      next.splice(index, 1, collection)
      this.collections = next
    }
  }

  collectionRemove(id: string) {
    this.collections = this.collections.filter((c) => c.id !== id)
  }

  collectionCorrupted(corrupted: boolean) {
    this.corrupted = corrupted
  }
}

export interface CreateLocalCollectionOptions {
  name: string
  description?: string
}

export interface UpdateLocalCollectionOptions {
  name?: string
  description?: string
}

export interface MutateCollectionEntryOptions {
  collectionId: string
  contentType: CollectionContentType
  entry: CollectionEntry
}

export interface CollectionService {
  getLocalCollections(): Promise<SharedState<LocalCollectionState>>

  createCollection(options: CreateLocalCollectionOptions): Promise<LocalCollection>

  updateCollection(id: string, options: UpdateLocalCollectionOptions): Promise<void>

  deleteCollection(id: string): Promise<void>

  addEntry(options: MutateCollectionEntryOptions): Promise<void>

  removeEntry(options: MutateCollectionEntryOptions): Promise<void>
}

export const CollectionServiceKey: ServiceKey<CollectionService> = 'CollectionService'
