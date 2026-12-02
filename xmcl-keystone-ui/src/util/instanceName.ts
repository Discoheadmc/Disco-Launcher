import { RuntimeVersions } from '@xmcl/instance'

export function generateBaseName(runtime: RuntimeVersions) {
  let name = runtime.minecraft
  if (runtime.forge) {
    name += `-forge${runtime.forge}`
  } else if (runtime.fabricLoader) {
    name += `-fabric${runtime.fabricLoader}`
  } else if (runtime.quiltLoader) {
    name += `-quilt${runtime.quiltLoader}`
  } else if (runtime.neoForged) {
    name += `-neoforge${runtime.neoForged}`
  } else if (runtime.labyMod) {
    name += `-labyMod${runtime.labyMod}`
  }
  if (runtime.optifine) {
    name += `-optifine${runtime.optifine}`
  }
  return name
}

export function generateDistinctName(baseName: string, names: string[]) {
  let name = baseName
  let idx = 1
  while (names.includes(name)) {
    name = `${name}-${idx++}`
  }
  return name
}

export function getEffectiveInstanceName(name: string, placeholder: string) {
  return name.trim() || placeholder
}

const INVALID_CHARS_PATTERN = /[<>:"/\\|?*]/

const WINDOWS_RESERVED_NAMES = /^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)/i

const PATH_TRAVERSAL_PATTERN = /(^|[\\/])\.\.($|[\\/])/

const WHITESPACE_OR_DOTS_ONLY = /^[\s.]+$/

export function validateInstanceName(name: string): true | 'empty' | 'invalidChars' | 'reservedName' | 'pathTraversal' | 'whitespaceOnly' | 'trailingDotOrSpace' {
  if (!name) {
    return 'whitespaceOnly'
  }
  if (PATH_TRAVERSAL_PATTERN.test(name)) {
    return 'pathTraversal'
  }
  if (WHITESPACE_OR_DOTS_ONLY.test(name)) {
    return 'whitespaceOnly'
  }
  if (INVALID_CHARS_PATTERN.test(name)) {
    return 'invalidChars'
  }
  if (WINDOWS_RESERVED_NAMES.test(name)) {
    return 'reservedName'
  }
  if (/[. ]$/.test(name)) {
    return 'trailingDotOrSpace'
  }
  return true
}
