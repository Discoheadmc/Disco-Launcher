import { open, readAllEntries } from '@xmcl/unzip'
import { stat } from 'fs-extra'
import { ZipFile, Entry } from '@xmcl/yauzl'

export interface ManagedZipFile {
  file: ZipFile
  entries: Record<string, Entry>
  dispose(): void
}

export class ZipManager {
  #files = new Map<string, Promise<ManagedZipFile>>()

  async close() {
    for (const file of new Set(this.#files.values())) {
      const f = await file
      f.file.close()
    }
  }

  async open(filePath: string): Promise<ManagedZipFile> {
    const pathKey = `path:${filePath}`
    const cachedByPath = this.#files.get(pathKey)
    if (cachedByPath) return cachedByPath

    const fStat = await stat(filePath)
    const inodeKey = `inode:${fStat.ino}`

    const cachedByInode = this.#files.get(inodeKey)
    if (cachedByInode) {
      return cachedByInode
    }

    const promise = open(filePath).then(async (zip) => {
      const dispose = () => {
        if (zip.isOpen) {
          zip.close()
        }
        this.#files.delete(pathKey)
        this.#files.delete(inodeKey)
      }
      zip.once('close', dispose)

      const file: ManagedZipFile = {
        file: zip,
        entries: Object.fromEntries((await readAllEntries(zip)).map(e => [e.fileName, e])),
        dispose,
      }
      return file
    })

    this.#files.set(pathKey, promise)
    this.#files.set(inodeKey, promise)

    return promise
  }
}
