import { constants } from 'fs'
import { access, chmod } from 'fs-extra'
import { open, type FileHandle } from 'fs/promises'
import { isSystemError } from '@xmcl/utils'
import { ENOENT_ERROR, EPERM_ERROR } from '../util/fs'
import { isNonnull } from '../util/object'
import { Platform } from '@xmcl/runtime-api'
import { isAbsolute, join, relative, resolve, sep } from 'path'

export enum JavaValidation {
  Okay,
  NotExisted,
  NoPermission,
}

export type JavaInstallFailurePhase = 'download-or-extract' | 'permission' | 'parse-or-spawn'

export interface JavaInstallFailureProbe {
  exeExists: boolean
  validation: JavaValidation | undefined
}

export function getWindowsNativeArchForIa32(
  platform = process.platform,
  arch = process.arch,
  environment = process.env,
): 'x64' | 'arm64' | undefined {
  if (platform !== 'win32' || arch !== 'ia32') return undefined
  switch (environment.PROCESSOR_ARCHITEW6432?.toUpperCase()) {
    case 'AMD64': return 'x64'
    case 'ARM64': return 'arm64'
    default: return undefined
  }
}

export function sanitizeJavaResolveOutput(output: string | undefined) {
  if (!output) return undefined
  return output
    .replace(/(?:[A-Za-z]:[\\/]|\/(?:home|Users)\/)[^\r\n]*/g, '<path>')
    .slice(0, 1024)
}

export function classifyJavaInstallFailure({ exeExists, validation }: JavaInstallFailureProbe): JavaInstallFailurePhase {
  if (!exeExists) {
    return 'download-or-extract'
  }
  if (validation === JavaValidation.NoPermission) {
    return 'permission'
  }
  return 'parse-or-spawn'
}

export function getJavaExeFilePath(javaPath: string, platform: Platform) {
  return platform.os === 'osx' && !javaPath.endsWith('zulu')
    ? join(javaPath, 'jre.bundle', 'Contents', 'Home', 'bin', 'java')
    : join(javaPath, 'bin',
      platform.os === 'windows' ? 'java.exe' : 'java')
}

export function getManagedJavaComponent(javaPath: string, jreRoot: string) {
  const pathFromRoot = relative(resolve(jreRoot), resolve(javaPath))
  if (!pathFromRoot || isAbsolute(pathFromRoot) || pathFromRoot === '..' || pathFromRoot.startsWith(`..${sep}`)) {
    return undefined
  }
  const folder = pathFromRoot.split(sep)[0]
  const forceZulu = folder.endsWith('-zulu')
  return {
    component: forceZulu ? folder.slice(0, -'-zulu'.length) : folder,
    forceZulu,
  }
}

export async function validateJavaPath(javaPath: string): Promise<JavaValidation> {
  try {
    await access(javaPath, constants.X_OK)
    return JavaValidation.Okay
  } catch (e) {
    if (isSystemError(e)) {
      if (e.code === ENOENT_ERROR) {
        return JavaValidation.NotExisted
      } else if (e.code === EPERM_ERROR || e.code === 'EACCES') {
        try {
          return await chmod(javaPath, 0o765).then(() => JavaValidation.Okay, () => JavaValidation.NoPermission)
        } catch {
          return JavaValidation.NoPermission
        }
      }
    }
    throw e
  }
}

export async function detectExecutableLibc(exePath: string): Promise<'musl' | 'glibc' | undefined> {
  let handle: FileHandle | undefined
  try {
    handle = await open(exePath, 'r')

    const header = Buffer.alloc(64)
    const { bytesRead } = await handle.read(header, 0, 64, 0)
    if (bytesRead < 64) return undefined
    if (header[0] !== 0x7f || header[1] !== 0x45 || header[2] !== 0x4c || header[3] !== 0x46) {
      return undefined
    }

    const is64 = header[4] === 2
    const isLE = header[5] === 1
    const readUInt = (buf: Buffer, offset: number, size: 2 | 4 | 8): number => {
      if (size === 8) return Number(isLE ? buf.readBigUInt64LE(offset) : buf.readBigUInt64BE(offset))
      if (size === 4) return isLE ? buf.readUInt32LE(offset) : buf.readUInt32BE(offset)
      return isLE ? buf.readUInt16LE(offset) : buf.readUInt16BE(offset)
    }

    const phoff = is64 ? readUInt(header, 0x20, 8) : readUInt(header, 0x1c, 4)
    const phentsize = is64 ? readUInt(header, 0x36, 2) : readUInt(header, 0x2a, 2)
    const phnum = is64 ? readUInt(header, 0x38, 2) : readUInt(header, 0x2c, 2)
    if (!phoff || !phentsize || !phnum || phnum > 128) return undefined

    const phTable = Buffer.alloc(phentsize * phnum)
    const { bytesRead: phRead } = await handle.read(phTable, 0, phTable.length, phoff)
    if (phRead < phTable.length) return undefined

    const PT_INTERP = 3
    for (let i = 0; i < phnum; i++) {
      const base = i * phentsize
      if (readUInt(phTable, base, 4) !== PT_INTERP) continue
      const pOffset = is64 ? readUInt(phTable, base + 8, 8) : readUInt(phTable, base + 4, 4)
      const pFilesz = is64 ? readUInt(phTable, base + 32, 8) : readUInt(phTable, base + 16, 4)
      if (!pFilesz || pFilesz > 4096) return undefined

      const interp = Buffer.alloc(pFilesz)
      const { bytesRead: iRead } = await handle.read(interp, 0, pFilesz, pOffset)
      if (iRead < pFilesz) return undefined
      const nulIndex = interp.indexOf(0)
      const interpStr = interp.toString('utf-8', 0, nulIndex >= 0 ? nulIndex : pFilesz)

      if (interpStr.includes('ld-musl')) return 'musl'
      if (interpStr.includes('ld-linux') || interpStr.includes('/ld.so') || interpStr.includes('ld64.so')) return 'glibc'
      return undefined
    }
    return undefined
  } catch {
    return undefined
  } finally {
    await handle?.close().catch(() => {})
  }
}

export interface TsingHuaJreTarget {
  fileName: string
  url: string
  sha256Url?: string
}

export function parseTsingHuaAdoptOpenJDKFileList(fileList: string[], os: 'linux' | 'windows' | 'unknown' | 'mac', arch: '32' | '64'): TsingHuaJreTarget | undefined {
  const list = fileList.map(l => l.split('/').slice(5))
  const zipFile = list.find(l => l[0] === 'jre' &&
    l[1] === `x${arch}` &&
    l[2] === os &&
    (l[3].endsWith('.zip') || l[3].endsWith('.tar.gz')))
  if (zipFile) {
    const sha256File = list.find(l => l[3] === `${zipFile[3]}.sha256.txt`)
    return {
      fileName: zipFile[zipFile.length - 1],
      url: `https://mirrors.tuna.tsinghua.edu.cn/AdoptOpenJDK/8/${zipFile.join('/')}`,
      sha256Url: sha256File ? `https://mirrors.tuna.tsinghua.edu.cn/AdoptOpenJDK/8/${sha256File?.join('/')}` : undefined,
    }
  }
  return undefined
}

export function parseTsingHuaAdpotOpenJDKHotspotArchive(pageText: string, baseUrl: string): TsingHuaJreTarget | undefined {
  const exp = /<a href="([a-zA-Z0-9-._]+)" title="([a-zA-Z0-9-._]+)">/g
  const result = pageText.match(exp)

  const targets = result?.map((r) => new RegExp(exp).exec(r))
    .filter(isNonnull)
    .map((a) => a[1]) ?? []

  const target = targets.find((target) => (target.indexOf('hotspot') !== -1 && target.endsWith('.zip')) || target.endsWith('.tar.gz'))
  if (target) {
    return {
      fileName: target,
      url: `${baseUrl}${target}`,
    }
  }

  return undefined
}

export function getTsingHuaAdpotOponJDKPageUrl(os: 'linux' | 'windows' | 'unknown' | 'mac', arch: '32' | '64', java: '8' | '9' | '11' | '12' | '13' | '14' | '15' | '16') {
  return `https://mirrors.tuna.tsinghua.edu.cn/AdoptOpenJDK/${java}/jre/x${arch}/${os}/`
}
