import { describe, expect, test } from 'vitest'
import { getBackgroundPageEnabled, getBackgroundPageGroup } from './backgroundPage'

describe('backgroundPage', () => {
  test('maps main routes to page groups', () => {
    expect(getBackgroundPageGroup('/')).toBe('home')
    expect(getBackgroundPageGroup('')).toBe('home')
    expect(getBackgroundPageGroup('/mods')).toBe('instance')
    expect(getBackgroundPageGroup('/save')).toBe('instance')
    expect(getBackgroundPageGroup('/resourcepacks')).toBe('instance')
    expect(getBackgroundPageGroup('/shaderpacks')).toBe('instance')
    expect(getBackgroundPageGroup('/store/modrinth')).toBe('store')
    expect(getBackgroundPageGroup('/setting')).toBe('settings')
    expect(getBackgroundPageGroup('/me')).toBe('account')
  })

  test('an unknown instance subpage stays in the instance group', () => {
    expect(getBackgroundPageGroup('/some/new/instance/page')).toBe('instance')
  })

  test('enables exactly the selected groups', () => {
    const flags = { home: false, instance: false, store: false, settings: false, account: false }
    expect(getBackgroundPageEnabled('home', flags)).toBe(false)
    expect(getBackgroundPageEnabled('instance', { ...flags, instance: true })).toBe(true)
    expect(getBackgroundPageEnabled('store', { ...flags, instance: true })).toBe(false)
    expect(getBackgroundPageEnabled('account', { ...flags, account: true })).toBe(true)
  })
})