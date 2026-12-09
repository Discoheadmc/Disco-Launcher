import type { JavaRecord } from '@xmcl/runtime-api'

export function resolvePinChoice(
  value: JavaRecord | undefined,
  isAuto: boolean,
  autoResolvedPath: string | undefined,
): string | undefined {
  if (!value || value.path === '') return undefined
  if (isAuto && autoResolvedPath && value.path === autoResolvedPath) return undefined
  return value.path
}

export function shouldClearPinOnRemove(
  removedPath: string | undefined,
  currentPin: string | undefined,
): boolean {
  if (!removedPath || !currentPin) return false
  return removedPath === currentPin
}
