import * as THREE from 'three'

const loader = new THREE.TextureLoader()
const cache = new Map<string, THREE.Texture | null | Promise<THREE.Texture | null>>()

export function blockTextureUrl(block: string) {
  return `http://launcher/block-texture?block=${encodeURIComponent(block)}`
}

export function loadBlockTexture(block: string): Promise<THREE.Texture | null> {
  const existing = cache.get(block)
  if (existing instanceof Promise) return existing
  if (existing !== undefined) return Promise.resolve(existing)

  const promise = new Promise<THREE.Texture | null>((resolve) => {
    loader.load(
      blockTextureUrl(block),
      (texture) => {
        texture.magFilter = THREE.NearestFilter
        texture.minFilter = THREE.NearestFilter
        ;(texture as any).colorSpace = (THREE as any).SRGBColorSpace
        cache.set(block, texture)
        resolve(texture)
      },
      undefined,
      () => {
        cache.set(block, null)
        resolve(null)
      },
    )
  })
  cache.set(block, promise)
  return promise
}
