export function isSelectableGameVersion(version: string) {
  return !version.includes('-') && /^\d+(\.\d+)*$/.test(version)
}

export function getSelectableGameVersionIds(versions: string[], current?: string) {
  const result = versions.filter(isSelectableGameVersion)
  if (current && isSelectableGameVersion(current) && !result.includes(current)) {
    result.unshift(current)
  }
  return result
}

export function getPickerGameVersionIds(versions: { id: string; type: string }[], current?: string, showSnapshots = false) {
  const result = showSnapshots
    ? versions.map((v) => v.id)
    : versions.filter((v) => v.type === 'release').map((v) => v.id)
  if (current && !result.includes(current)) {
    result.unshift(current)
  }
  return result
}
