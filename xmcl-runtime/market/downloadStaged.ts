import { DownloadOptions, download } from '@xmcl/file-transfer'
import { rename, unlink } from 'fs/promises'

export async function downloadStaged(options: Omit<DownloadOptions, 'destination'> & {
  destination: string
}): Promise<void> {
  const { destination } = options
  const pending = destination + '.pending'

  try {
    await download({ ...options, destination: pending })
  } catch (e) {
    await unlink(pending).catch(() => undefined)
    throw e
  }

  try {
    await rename(pending, destination)
  } catch (e: any) {
    if (e && e.code === 'EEXIST') {
      await unlink(destination).catch(() => undefined)
      try {
        await rename(pending, destination)
        return
      } catch (e2) {
        await unlink(pending).catch(() => undefined)
        throw e2
      }
    }
    await unlink(pending).catch(() => undefined)
    throw e
  }
}
