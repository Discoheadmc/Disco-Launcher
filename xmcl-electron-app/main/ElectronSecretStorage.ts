import { SecretStorage } from '@xmcl/runtime/app'
import { safeStorage } from 'electron'
import filenamify from 'filenamify'
import { ensureDir, readFile, unlink, writeFile } from 'fs-extra'
import { join } from 'path'

const MARKER_ENC = Buffer.from('ENC1')
const MARKER_RAW = Buffer.from('RAW1')
const MARKER_LEN = 4

function getBackend() {
  try {
    return process.platform === 'linux' && typeof safeStorage.getSelectedStorageBackend === 'function'
      ? safeStorage.getSelectedStorageBackend()
      : 'n/a'
  } catch {
    return 'unknown'
  }
}

function probeHealthy(): boolean {
  try {
    if (!safeStorage.isEncryptionAvailable()) return false
    const probe = 'xmcl-safe-storage-probe'
    const decrypted = safeStorage.decryptString(safeStorage.encryptString(probe))
    return decrypted === probe
  } catch {
    return false
  }
}

export class ElectronSecretStorage implements SecretStorage {
  private healthy?: boolean

  private isEncryptionDisabled?: () => boolean

  constructor(private dir: string) {}

  setEncryptionDisabledProvider(provider: () => boolean) {
    this.isEncryptionDisabled = provider
  }

  private ensureHealthy(): boolean {
    if (this.isEncryptionDisabled?.()) return false
    if (this.healthy === undefined) {
      this.healthy = probeHealthy()
      // eslint-disable-next-line no-console
      console.log(`[SecretStorage] safeStorage healthy=${this.healthy} backend=${getBackend()}`)
    }
    return this.healthy
  }

  async get(service: string, account: string): Promise<string | undefined> {
    const key = filenamify(service + '@' + account)
    const buf = await readFile(join(this.dir, key)).catch(() => undefined)
    if (!buf) return undefined

    const marker = buf.subarray(0, MARKER_LEN)
    if (marker.equals(MARKER_RAW)) {
      return buf.subarray(MARKER_LEN).toString('utf-8')
    }
    if (marker.equals(MARKER_ENC)) {
      try {
        return safeStorage.decryptString(buf.subarray(MARKER_LEN))
      } catch {
        return undefined
      }
    }
    try {
      return safeStorage.decryptString(buf)
    } catch {
      return undefined
    }
  }

  async put(service: string, account: string, value: string): Promise<void> {
    const key = filenamify(service + '@' + account)
    const file = join(this.dir, key)
    if (!value) {
      await unlink(file).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error
      })
      return
    }

    await ensureDir(this.dir)
    let data: Buffer | undefined
    if (this.ensureHealthy()) {
      try {
        data = Buffer.concat([MARKER_ENC, safeStorage.encryptString(value)])
      } catch {
        this.healthy = false
      }
    }
    if (!data) {
      data = Buffer.concat([MARKER_RAW, Buffer.from(value, 'utf-8')])
    }
    await writeFile(file, data)
  }
}
