export type BackgroundPageGroup = 'home' | 'instance' | 'store' | 'settings' | 'account'

export function getBackgroundPageGroup(path: string): BackgroundPageGroup {
  if (path === '/' || path === '') return 'home'
  if (path.startsWith('/store')) return 'store'
  if (path === '/setting') return 'settings'
  if (path === '/me') return 'account'
  return 'instance'
}

export function getBackgroundPageEnabled(group: BackgroundPageGroup, flags: {
  home: boolean
  instance: boolean
  store: boolean
  settings: boolean
  account: boolean
}): boolean {
  switch (group) {
    case 'home':
      return flags.home
    case 'instance':
      return flags.instance
    case 'store':
      return flags.store
    case 'settings':
      return flags.settings
    case 'account':
      return flags.account
  }
}