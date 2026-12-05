import { shallowRef } from 'vue'
import type { SaveChunkData } from '@xmcl/runtime-api'

const chunkClipboard = shallowRef<SaveChunkData[]>([])

export function useSavesChunkClipboard() {
  return chunkClipboard
}
