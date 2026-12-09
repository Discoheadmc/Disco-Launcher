import { describe, expect, test } from 'vitest'
import { getPickerGameVersionIds, getSelectableGameVersionIds, isSelectableGameVersion } from './gameVersion'

interface VersionEntry {
  id: string
  type: 'release' | 'snapshot' | 'old_alpha' | 'old_beta'
}

const manifest: VersionEntry[] = [
  { id: '26.1', type: 'release' },
  { id: '1.21.11', type: 'release' },
  { id: '24w14a', type: 'snapshot' },
  { id: '1.21.6-rc1', type: 'snapshot' },
  { id: '1.21-pre1', type: 'snapshot' },
  { id: 'b1.7.3', type: 'old_beta' },
  { id: 'a1.0.6', type: 'old_alpha' },
]

describe('gameVersion', () => {
  test('accepts modern release ids including 26.1', () => {
    expect(isSelectableGameVersion('1.21.11')).toBe(true)
    expect(isSelectableGameVersion('26.1')).toBe(true)
  })

  test('rejects snapshots and prereleases by name', () => {
    expect(isSelectableGameVersion('24w14a')).toBe(false)
    expect(isSelectableGameVersion('1.21-pre1')).toBe(false)
    expect(isSelectableGameVersion('1.21.6-rc1')).toBe(false)
  })

  test('keeps the current release visible even if metadata is stale', () => {
    expect(getSelectableGameVersionIds(['1.21.11', '1.21.10'], '26.1')).toEqual(['26.1', '1.21.11', '1.21.10'])
  })

  test('with snapshots off only releases are offered', () => {
    const ids = getPickerGameVersionIds(manifest, undefined, false)
    expect(ids).toEqual(['26.1', '1.21.11'])
  })

  test('with snapshots on every manifest entry is offered in manifest order', () => {
    const ids = getPickerGameVersionIds(manifest, undefined, true)
    expect(ids).toEqual(['26.1', '1.21.11', '24w14a', '1.21.6-rc1', '1.21-pre1', 'b1.7.3', 'a1.0.6'])
  })

  test('an instance already on a snapshot keeps that version selectable while snapshots are off', () => {
    const ids = getPickerGameVersionIds(manifest, '24w14a', false)
    expect(ids[0]).toBe('24w14a')
    expect(ids).toHaveLength(3)
  })

  test('an instance on an old alpha version keeps it selectable while snapshots are off', () => {
    const ids = getPickerGameVersionIds(manifest, 'a1.0.6', false)
    expect(ids[0]).toBe('a1.0.6')
  })
})
