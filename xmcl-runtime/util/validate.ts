import { Platform } from '@xmcl/runtime-api'
import { isSystemError } from '@xmcl/utils'
import { randomBytes } from 'crypto'
import { existsSync, mkdir, readdir, rmdir, stat, unlink, writeFile } from 'fs-extra'
import { statfs } from 'fs/promises'
import { dirname, join, resolve } from 'path'

/** Free space under this many bytes triggers the "low disk space" warning. */
const LOW_SPACE_BYTES = 5 * 1024 * 1024 * 1024

/** Windows paths this close to (or beyond) MAX_PATH get the long-path warning. */
const LONG_PATH_CHARS = 200

async function isExistedXMCLDir(path: string) {
  const versions = join(path, 'versions')
  const versionsExisted = existsSync(versions)
  const libraries = join(path, 'libraries')
  const librariesExisted = existsSync(libraries)
  const instances = join(path, 'instances')
  const instancesExisted = existsSync(instances)

  if (versionsExisted && librariesExisted && instancesExisted) {
    return true
  }
  return false
}

export function isValidPathName(pathName: string) {
  // eslint-disable-next-line no-useless-escape
  const allowedChars = /^[a-zA-Z0-9\-_\.\s\/\\:\(\)\,\[\]\{\}'"!@#\$%\^&\+=;~`]+$/
  if (!allowedChars.test(pathName)) {
    return false
  }
  return true
}

export async function validateDirectory(platform: Platform, path: string, skipCharCheck = false) {
  path = resolve(path)

  // Check if the path is the root of the drive
  if ((platform.os === 'osx' || platform.os === 'linux') && path === '/') {
    return 'bad'
  }

  if (!skipCharCheck && !isValidPathName(path)) {
    return 'invalidchar'
  }

  if (platform.os === 'windows') {
    if (/^[a-zA-Z]:\\$/.test(path)) {
      return 'bad'
    }
    const sysRoot = process.env.SystemRoot
    // should not under system root
    if (sysRoot && path.startsWith(sysRoot)) {
      return 'bad'
    }
  }

  // path should not under exe dir
  const exePath = process.execPath
  if (exePath && path.startsWith(dirname(exePath))) {
    return 'bad'
  }

  const fStat = await stat(path).catch(() => undefined)
  if (fStat) {
    if (!fStat.isDirectory()) {
      return 'nondictionary'
    }
    // Check if we can write under the directory
    try {
      const tempFileName = '.' + randomBytes(16).toString('hex')
      await writeFile(join(path, tempFileName), '.')
      await unlink(join(path, tempFileName))
    } catch (e) {
      if (isSystemError(e)) {
        if (e.code === 'EACCES') {
          return 'noperm'
        }
      }
      return 'bad'
    }
    // Check if the directory is empty
    if (await isExistedXMCLDir(path)) {
      return undefined
    }
    const files = await readdir(path)
    if (files.length > 0) {
      return 'exists'
    }
  } else {
    // Check if we have permission to create the directory
    try {
      await mkdir(path, { recursive: true })
      await rmdir(path)
    } catch (e) {
      if (isSystemError(e)) {
        if (e.code === 'EACCES') {
          return 'noperm'
        }
      }
      return 'bad'
    }
  }

  // Warnings only: the launcher still works, but tell the user why the choice
  // is risky. These never block the wizard's Next button.
  const warning = await getDirectoryWarning(platform, path)
  return warning ?? undefined
}

async function getDirectoryWarning(platform: Platform, path: string) {
  // A standard .minecraft folder is shared with vanilla; our layout differs.
  if (/(^|[\\/])\.minecraft[\\/]?$/i.test(path)) {
    return 'minecraft'
  }
  if (platform.os === 'windows') {
    if (/(^|[\\/])program files( \(x86\))?([\\/]|$)/i.test(path)) {
      return 'programfiles'
    }
    if (path.length >= LONG_PATH_CHARS) {
      return 'longpath'
    }
  }
  const spaceWarning = await getFreeSpaceWarning(path)
  return spaceWarning ?? undefined
}

async function getFreeSpaceWarning(path: string) {
  try {
    const info = await statfs(path)
    if (info && typeof info.bavail === 'number' && info.bsize > 0) {
      const freeBytes = info.bavail * info.bsize
      if (freeBytes < LOW_SPACE_BYTES) {
        return 'lowspace'
      }
    }
  } catch {
    // statfs unavailable or the path is not mounted: skip the check silently.
  }
  return undefined
}
