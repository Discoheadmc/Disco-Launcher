import { ensureDir, pathExists, pathExistsSync, readdir, readFile, stat, unlink, writeFile } from 'fs-extra'
import { join } from 'path'
import { deflateSync, gunzipSync, gzipSync, inflateSync } from 'zlib'
import { getBlockColor, TRANSPARENT_BLOCKS } from './blockColors'

export interface SaveRegionInfo {
  regionX: number
  regionZ: number
}

export interface RenderedRegion {
  regionX: number
  regionZ: number
  data: Uint8Array
  chunks: boolean[]
}

const REGION_FILE = /^r\.(-?\d+)\.(-?\d+)\.mca$/

const DIMENSION_DIRS: Record<string, string> = {
  'minecraft:overworld': '.',
  'minecraft:the_nether': 'DIM-1',
  'minecraft:the_end': 'DIM1',
}

function getDimensionDir(savePath: string, dimension: string): string {
  const [namespace, path] = dimension.split(':')
  const dimensionPath = namespace && path
    ? join(savePath, 'dimensions', namespace, ...path.split('/'))
    : undefined
  if (dimensionPath && pathExistsSync(join(dimensionPath, 'region'))) {
    return dimensionPath
  }

  const known = DIMENSION_DIRS[dimension]
  if (known) {
    return known === '.' ? savePath : join(savePath, known)
  }
  return dimensionPath ?? savePath
}

function getRegionDir(savePath: string, dimension: string): string {
  return join(getDimensionDir(savePath, dimension), 'region')
}

export async function listSaveDimensions(savePath: string): Promise<string[]> {
  const result = new Set<string>()
  for (const [dimension] of Object.entries(DIMENSION_DIRS)) {
    if (await pathExists(getRegionDir(savePath, dimension))) {
      result.add(dimension)
    }
  }
  const dimensionsRoot = join(savePath, 'dimensions')
  if (await pathExists(dimensionsRoot)) {
    const namespaces = await readdir(dimensionsRoot).catch(() => [])
    for (const namespace of namespaces) {
      const namespaceDir = join(dimensionsRoot, namespace)
      if (!(await stat(namespaceDir).then(s => s.isDirectory()).catch(() => false))) continue
      const paths = await readdir(namespaceDir).catch(() => [])
      for (const path of paths) {
        if (await pathExists(join(namespaceDir, path, 'region'))) {
          result.add(`${namespace}:${path}`)
        }
      }
    }
  }
  return [...result]
}

export async function getSaveRegions(savePath: string, dimension: string): Promise<SaveRegionInfo[]> {
  const dir = getRegionDir(savePath, dimension)
  const files = await readdir(dir).catch(() => [] as string[])
  const result: SaveRegionInfo[] = []
  for (const file of files) {
    const match = REGION_FILE.exec(file)
    if (match) {
      result.push({ regionX: Number(match[1]), regionZ: Number(match[2]) })
    }
  }
  return result
}

function readPacked(raw: Buffer, byteOffset: number, longCount: number, bits: number, index: number): number {
  if (bits <= 0 || longCount === 0) return 0
  const valuesPerLong = Math.floor(64 / bits)
  const longIndex = Math.floor(index / valuesPerLong)
  if (longIndex >= longCount) return 0
  const bitStart = (index % valuesPerLong) * bits
  const byteBase = byteOffset + longIndex * 8
  const hi = raw.readUInt32BE(byteBase)
  const lo = raw.readUInt32BE(byteBase + 4)
  const mask = (1 << bits) - 1
  if (bitStart + bits <= 32) {
    return (lo >>> bitStart) & mask
  }
  if (bitStart >= 32) {
    return (hi >>> (bitStart - 32)) & mask
  }
  const lowBits = 32 - bitStart
  const lowPart = lo >>> bitStart
  const highPart = (hi & ((1 << (bits - lowBits)) - 1)) << lowBits
  return (highPart | lowPart) & mask
}

interface DecodedSection {
  paletteNames: string[]
  dataOffset: number
  dataLen: number
  bits: number
  uniform: boolean
  uniformTransparent: boolean
}

interface DecodedChunk {
  raw: Buffer
  sections: Map<number, DecodedSection>
  minSectionY: number
  maxSectionY: number
  heightmapOffset: number
  heightmapLen: number
  heightmapBits: number
}

const TAG_END = 0
const TAG_BYTE = 1
const TAG_INT = 3
const TAG_STRING = 8
const TAG_LIST = 9
const TAG_COMPOUND = 10
const TAG_LONG_ARRAY = 12

class ChunkNbtReader {
  pos = 0
  constructor(public readonly buf: Buffer) {}

  u8(): number { return this.buf[this.pos++] }
  i8(): number { const v = this.buf.readInt8(this.pos); this.pos += 1; return v }
  u16(): number { const v = this.buf.readUInt16BE(this.pos); this.pos += 2; return v }
  i32(): number { const v = this.buf.readInt32BE(this.pos); this.pos += 4; return v }

  str(): string {
    const len = this.u16()
    const s = this.buf.toString('utf8', this.pos, this.pos + len)
    this.pos += len
    return s
  }

  skipStr(): void { const len = this.u16(); this.pos += len }

  skip(type: number): void {
    switch (type) {
      case 1: this.pos += 1; break
      case 2: this.pos += 2; break
      case 3: this.pos += 4; break
      case 4: this.pos += 8; break
      case 5: this.pos += 4; break
      case 6: this.pos += 8; break
      case 7: { const n = this.i32(); this.pos += n; break }
      case 8: { const n = this.u16(); this.pos += n; break }
      case 9: { // list
        const et = this.u8()
        const n = this.i32()
        for (let i = 0; i < n; i++) this.skip(et)
        break
      }
      case 10: this.skipCompound(); break
      case 11: { const n = this.i32(); this.pos += n * 4; break }
      case 12: { const n = this.i32(); this.pos += n * 8; break }
      default: break
    }
  }

  skipCompound(): void {
    for (;;) {
      const t = this.u8()
      if (t === TAG_END) break
      this.skipStr()
      this.skip(t)
    }
  }

  readLongArrayRef(): { offset: number; len: number } {
    const len = this.i32()
    const offset = this.pos
    this.pos += len * 8
    return { offset, len }
  }
}

function parsePaletteEntry(r: ChunkNbtReader): string {
  let name = 'air'
  for (;;) {
    const t = r.u8()
    if (t === TAG_END) break
    const key = r.str()
    if (t === TAG_STRING && key === 'Name') {
      name = r.str()
    } else {
      r.skip(t)
    }
  }
  return name
}

function parsePalette(r: ChunkNbtReader): string[] {
  const et = r.u8()
  const n = r.i32()
  const names: string[] = []
  for (let i = 0; i < n; i++) {
    if (et === TAG_COMPOUND) {
      names.push(parsePaletteEntry(r))
    } else {
      r.skip(et)
    }
  }
  return names
}

function parseSection(r: ChunkNbtReader, out: DecodedChunk): void {
  let y = NaN
  let paletteNames: string[] | undefined
  let dataOffset = -1
  let dataLen = 0
  for (;;) {
    const t = r.u8()
    if (t === TAG_END) break
    const key = r.str()
    if (t === TAG_BYTE && key === 'Y') {
      y = r.i8()
    } else if (t === TAG_COMPOUND && key === 'block_states') {
      for (;;) {
        const tt = r.u8()
        if (tt === TAG_END) break
        const k2 = r.str()
        if (tt === TAG_LIST && k2 === 'palette') {
          paletteNames = parsePalette(r)
        } else if (tt === TAG_LONG_ARRAY && k2 === 'data') {
          const ref = r.readLongArrayRef()
          dataOffset = ref.offset
          dataLen = ref.len
        } else {
          r.skip(tt)
        }
      }
    } else if (t === TAG_LIST && key === 'Palette') {
      paletteNames = parsePalette(r)
    } else if (t === TAG_LONG_ARRAY && key === 'BlockStates') {
      const ref = r.readLongArrayRef()
      dataOffset = ref.offset
      dataLen = ref.len
    } else {
      r.skip(t)
    }
  }

  if (!paletteNames || paletteNames.length === 0 || Number.isNaN(y)) return
  if (y < out.minSectionY) out.minSectionY = y
  if (y > out.maxSectionY) out.maxSectionY = y
  const bits = Math.max(4, Math.ceil(Math.log2(paletteNames.length)))
  const uniform = dataOffset < 0 || paletteNames.length === 1
  const uniformTransparent = uniform && isTransparent(paletteNames[0] ?? 'air')
  out.sections.set(y, { paletteNames, dataOffset, dataLen, bits, uniform, uniformTransparent })
}

function parseSectionsList(r: ChunkNbtReader, out: DecodedChunk): void {
  const et = r.u8()
  const n = r.i32()
  for (let i = 0; i < n; i++) {
    if (et === TAG_COMPOUND) {
      parseSection(r, out)
    } else {
      r.skip(et)
    }
  }
}

function parseHeightmaps(r: ChunkNbtReader, out: DecodedChunk): void {
  for (;;) {
    const t = r.u8()
    if (t === TAG_END) break
    const key = r.str()
    if (t === TAG_LONG_ARRAY && key === 'MOTION_BLOCKING') {
      const ref = r.readLongArrayRef()
      out.heightmapOffset = ref.offset
      out.heightmapLen = ref.len
    } else {
      r.skip(t)
    }
  }
}

function parseChunkBody(r: ChunkNbtReader, out: DecodedChunk): void {
  for (;;) {
    const t = r.u8()
    if (t === TAG_END) break
    const key = r.str()
    if (t === TAG_COMPOUND && key === 'Level') {
      parseChunkBody(r, out)
    } else if (t === TAG_LIST && (key === 'sections' || key === 'Sections')) {
      parseSectionsList(r, out)
    } else if (t === TAG_COMPOUND && key === 'Heightmaps') {
      parseHeightmaps(r, out)
    } else {
      r.skip(t)
    }
  }
}

function decodeChunk(raw: Buffer): DecodedChunk | undefined {
  const r = new ChunkNbtReader(raw)
  const rootType = r.u8()
  if (rootType !== TAG_COMPOUND) return undefined
  r.skipStr()

  const out: DecodedChunk = {
    raw,
    sections: new Map(),
    minSectionY: Number.POSITIVE_INFINITY,
    maxSectionY: Number.NEGATIVE_INFINITY,
    heightmapOffset: -1,
    heightmapLen: 0,
    heightmapBits: 0,
  }
  parseChunkBody(r, out)

  if (out.sections.size === 0) return undefined
  if (out.heightmapLen > 0) {
    const valuesPerLong = Math.ceil(256 / out.heightmapLen)
    out.heightmapBits = Math.floor(64 / valuesPerLong)
  }
  return out
}

function isTransparent(name: string): boolean {
  const id = name.startsWith('minecraft:') ? name.slice('minecraft:'.length) : name
  return TRANSPARENT_BLOCKS.has(id)
}

function getColumnSurface(chunk: DecodedChunk, x: number, z: number, maxHeight: number): [number, number, number, number] | undefined {
  const minY = chunk.minSectionY * 16
  const maxY = chunk.maxSectionY * 16 + 15

  let worldY = maxY
  if (chunk.heightmapOffset >= 0 && chunk.heightmapBits > 0) {
    const hm = readPacked(chunk.raw, chunk.heightmapOffset, chunk.heightmapLen, chunk.heightmapBits, z * 16 + x)
    if (hm > 0) {
      worldY = Math.min(maxY, minY + hm - 1)
    }
  }
  if (worldY > maxHeight) worldY = maxHeight

  while (worldY >= minY) {
    const sectionY = Math.floor(worldY / 16)
    const section = chunk.sections.get(sectionY)
    if (!section) {
      worldY = sectionY * 16 - 1
      continue
    }
    if (section.uniform) {
      if (!section.uniformTransparent) {
        const [r, g, b] = getBlockColor(section.paletteNames[0] ?? 'air')
        return [r, g, b, worldY]
      }
      worldY = sectionY * 16 - 1
      continue
    }
    const localY = worldY - sectionY * 16
    const index = localY * 256 + z * 16 + x
    const paletteIndex = readPacked(chunk.raw, section.dataOffset, section.dataLen, section.bits, index)
    const name = section.paletteNames[paletteIndex] ?? 'air'
    if (name && !isTransparent(name)) {
      const [r, g, b] = getBlockColor(name)
      return [r, g, b, worldY]
    }
    worldY--
  }
  return undefined
}

export async function renderSaveRegion(
  savePath: string,
  dimension: string,
  regionX: number,
  regionZ: number,
  maxHeight = Number.POSITIVE_INFINITY,
): Promise<RenderedRegion> {
  const file = join(getRegionDir(savePath, dimension), `r.${regionX}.${regionZ}.mca`)
  const data = new Uint8Array(512 * 512 * 4)
  const chunks: boolean[] = new Array(1024).fill(false)
  const heights = new Int32Array(512 * 512).fill(-2147483648)

  const buffer = await readFile(file).catch(() => undefined)
  if (!buffer || buffer.length < 8192) {
    return { regionX, regionZ, data, chunks }
  }

  for (let localZ = 0; localZ < 32; localZ++) {
    for (let localX = 0; localX < 32; localX++) {
      const headerOffset = 4 * (localX + localZ * 32)
      const sectorOffset = (buffer[headerOffset] << 16) | (buffer[headerOffset + 1] << 8) | buffer[headerOffset + 2]
      if (sectorOffset === 0) continue

      const start = sectorOffset * 4096
      if (start + 5 > buffer.length) continue
      const length = (buffer[start] << 24) | (buffer[start + 1] << 16) | (buffer[start + 2] << 8) | buffer[start + 3]
      const compression = buffer[start + 4]
      if (length <= 0 || start + 5 + length - 1 > buffer.length) continue

      const payload = buffer.subarray(start + 5, start + 4 + length)
      let decoded: DecodedChunk | undefined
      try {
        const raw = compression === 1 ? gunzipSync(payload) : inflateSync(payload)
        decoded = decodeChunk(raw)
      } catch {
        continue
      }

      chunks[localX + localZ * 32] = true
      if (!decoded) continue

      const baseX = localX * 16
      const baseZ = localZ * 16
      for (let cz = 0; cz < 16; cz++) {
        for (let cx = 0; cx < 16; cx++) {
          const surface = getColumnSurface(decoded, cx, cz, maxHeight)
          if (!surface) continue
          const px = baseX + cx
          const pz = baseZ + cz
          const pixel = pz * 512 + px
          const offset = pixel * 4
          data[offset] = surface[0]
          data[offset + 1] = surface[1]
          data[offset + 2] = surface[2]
          data[offset + 3] = 255
          heights[pixel] = surface[3]
        }
      }
    }
  }

  for (let pz = 1; pz < 512; pz++) {
    for (let px = 0; px < 512; px++) {
      const pixel = pz * 512 + px
      if (heights[pixel] === -2147483648) continue
      const north = heights[(pz - 1) * 512 + px]
      if (north === -2147483648) continue
      const dy = heights[pixel] - north
      const factor = Math.max(0.65, Math.min(1.35, 1 + dy * 0.05))
      const offset = pixel * 4
      data[offset] = Math.max(0, Math.min(255, Math.round(data[offset] * factor)))
      data[offset + 1] = Math.max(0, Math.min(255, Math.round(data[offset + 1] * factor)))
      data[offset + 2] = Math.max(0, Math.min(255, Math.round(data[offset + 2] * factor)))
    }
  }

  return { regionX, regionZ, data, chunks }
}

export async function deleteSaveChunks(
  savePath: string,
  dimension: string,
  chunks: Array<{ chunkX: number; chunkZ: number }>,
): Promise<void> {
  const dir = getRegionDir(savePath, dimension)

  const byRegion = new Map<string, Array<{ chunkX: number; chunkZ: number }>>()
  for (const chunk of chunks) {
    const regionX = chunk.chunkX >> 5
    const regionZ = chunk.chunkZ >> 5
    const key = `${regionX}.${regionZ}`
    const list = byRegion.get(key) ?? []
    list.push(chunk)
    byRegion.set(key, list)
  }

  for (const [key, list] of byRegion) {
    const file = join(dir, `r.${key}.mca`)
    const buffer = await readFile(file).catch(() => undefined)
    if (!buffer || buffer.length < 8192) continue

    for (const { chunkX, chunkZ } of list) {
      const index = (chunkX & 31) + (chunkZ & 31) * 32
      const locOffset = index * 4
      const timeOffset = 4096 + index * 4
      buffer.writeUInt32BE(0, locOffset)
      buffer.writeUInt32BE(0, timeOffset)
    }

    let hasChunk = false
    for (let i = 0; i < 1024; i++) {
      if (buffer.readUInt32BE(i * 4) !== 0) {
        hasChunk = true
        break
      }
    }

    if (hasChunk) {
      await writeFile(file, buffer)
    } else {
      await unlink(file).catch(() => undefined)
    }
  }
}

export interface SaveChunkData {
  chunkX: number
  chunkZ: number
  compression: number
  data: Uint8Array
}

interface StoredChunk {
  compression: number
  data: Uint8Array
  timestamp: number
}

function parseRegionChunks(buffer: Buffer): Map<number, StoredChunk> {
  const map = new Map<number, StoredChunk>()
  if (buffer.length < 8192) return map
  for (let index = 0; index < 1024; index++) {
    const headerOffset = index * 4
    const sectorOffset = (buffer[headerOffset] << 16) | (buffer[headerOffset + 1] << 8) | buffer[headerOffset + 2]
    if (sectorOffset === 0) continue
    const start = sectorOffset * 4096
    if (start + 5 > buffer.length) continue
    const length = buffer.readUInt32BE(start)
    if (length <= 0 || start + 4 + length > buffer.length) continue
    const compression = buffer[start + 4]
    const data = Uint8Array.from(buffer.subarray(start + 5, start + 4 + length))
    const timestamp = buffer.readUInt32BE(4096 + headerOffset)
    map.set(index, { compression, data, timestamp })
  }
  return map
}

function serializeRegionChunks(entries: Map<number, StoredChunk>): Buffer {
  const locations = Buffer.alloc(4096)
  const timestamps = Buffer.alloc(4096)
  const sectors: Buffer[] = []
  let sectorPointer = 2
  for (const [index, { compression, data, timestamp }] of entries) {
    const recordLength = 5 + data.length
    const sectorCount = Math.ceil(recordLength / 4096)
    if (sectorCount > 255) continue
    const padded = Buffer.alloc(sectorCount * 4096)
    padded.writeUInt32BE(1 + data.length, 0)
    padded.writeUInt8(compression, 4)
    Buffer.from(data.buffer, data.byteOffset, data.byteLength).copy(padded, 5)
    sectors.push(padded)
    const headerOffset = index * 4
    locations.writeUInt8((sectorPointer >> 16) & 0xff, headerOffset)
    locations.writeUInt8((sectorPointer >> 8) & 0xff, headerOffset + 1)
    locations.writeUInt8(sectorPointer & 0xff, headerOffset + 2)
    locations.writeUInt8(sectorCount & 0xff, headerOffset + 3)
    timestamps.writeUInt32BE(timestamp >>> 0, headerOffset)
    sectorPointer += sectorCount
  }
  return Buffer.concat([locations, timestamps, ...sectors])
}

function groupChunksByRegion<T extends { chunkX: number; chunkZ: number }>(chunks: T[]): Map<string, T[]> {
  const byRegion = new Map<string, T[]>()
  for (const chunk of chunks) {
    const key = `${chunk.chunkX >> 5}.${chunk.chunkZ >> 5}`
    const list = byRegion.get(key) ?? []
    list.push(chunk)
    byRegion.set(key, list)
  }
  return byRegion
}

export async function readSaveChunks(
  savePath: string,
  dimension: string,
  chunks: Array<{ chunkX: number; chunkZ: number }>,
): Promise<SaveChunkData[]> {
  const dir = getRegionDir(savePath, dimension)
  const result: SaveChunkData[] = []
  for (const [key, list] of groupChunksByRegion(chunks)) {
    const file = join(dir, `r.${key}.mca`)
    const buffer = await readFile(file).catch(() => undefined)
    if (!buffer || buffer.length < 8192) continue
    for (const { chunkX, chunkZ } of list) {
      const index = (chunkX & 31) + (chunkZ & 31) * 32
      const headerOffset = index * 4
      const sectorOffset = (buffer[headerOffset] << 16) | (buffer[headerOffset + 1] << 8) | buffer[headerOffset + 2]
      if (sectorOffset === 0) continue
      const start = sectorOffset * 4096
      if (start + 5 > buffer.length) continue
      const length = buffer.readUInt32BE(start)
      if (length <= 0 || start + 4 + length > buffer.length) continue
      const compression = buffer[start + 4]
      const data = Uint8Array.from(buffer.subarray(start + 5, start + 4 + length))
      result.push({ chunkX, chunkZ, compression, data })
    }
  }
  return result
}

export async function writeSaveChunks(
  savePath: string,
  dimension: string,
  chunks: SaveChunkData[],
): Promise<void> {
  if (chunks.length === 0) return
  const dir = getRegionDir(savePath, dimension)
  await ensureDir(dir)
  const now = Math.floor(Date.now() / 1000)
  for (const [key, list] of groupChunksByRegion(chunks)) {
    const file = join(dir, `r.${key}.mca`)
    const buffer = await readFile(file).catch(() => undefined)
    const entries = buffer ? parseRegionChunks(buffer) : new Map<number, StoredChunk>()
    for (const { chunkX, chunkZ, compression, data } of list) {
      const index = (chunkX & 31) + (chunkZ & 31) * 32
      entries.set(index, { compression, data, timestamp: now })
    }
    await writeFile(file, serializeRegionChunks(entries))
  }
}

function patchChunkPositionInCompound(r: ChunkNbtReader, chunkX: number, chunkZ: number): void {
  for (;;) {
    const t = r.u8()
    if (t === TAG_END) break
    const key = r.str()
    if (t === TAG_INT && key === 'xPos') {
      r.buf.writeInt32BE(chunkX | 0, r.pos)
      r.pos += 4
    } else if (t === TAG_INT && key === 'zPos') {
      r.buf.writeInt32BE(chunkZ | 0, r.pos)
      r.pos += 4
    } else if (t === TAG_COMPOUND && key === 'Level') {
      patchChunkPositionInCompound(r, chunkX, chunkZ)
    } else {
      r.skip(t)
    }
  }
}

function patchChunkPosition(raw: Buffer, chunkX: number, chunkZ: number): void {
  const r = new ChunkNbtReader(raw)
  if (r.u8() !== TAG_COMPOUND) return
  r.skipStr()
  patchChunkPositionInCompound(r, chunkX, chunkZ)
}

export function relocateSaveChunks(chunks: SaveChunkData[], offsetX: number, offsetZ: number): SaveChunkData[] {
  if (offsetX === 0 && offsetZ === 0) return chunks
  return chunks.map((c) => {
    const chunkX = c.chunkX + offsetX
    const chunkZ = c.chunkZ + offsetZ
    let raw: Buffer
    try {
      if (c.compression === 1) raw = gunzipSync(c.data)
      else if (c.compression === 2) raw = inflateSync(c.data)
      else raw = Buffer.from(c.data)
    } catch {
      return { chunkX, chunkZ, compression: c.compression, data: c.data }
    }
    patchChunkPosition(raw, chunkX, chunkZ)
    let data: Uint8Array
    if (c.compression === 1) data = gzipSync(raw)
    else if (c.compression === 2) data = deflateSync(raw)
    else data = raw
    return { chunkX, chunkZ, compression: c.compression, data }
  })
}
