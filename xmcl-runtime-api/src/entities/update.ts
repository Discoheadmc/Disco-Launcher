/* eslint-disable camelcase */

export interface ReleaseFile {
  name: string
  url: string
}

export const enum ElectronUpdateOperation {
  AutoUpdater = 'autoupdater',
  Asar = 'asar',
  Manual = 'manual',
  Appx = 'appx',
}

export interface ReleaseInfo {
  name: string
  body: string
  date: string
  files: Array<ReleaseFile>
  newUpdate: boolean
  operation: string
}
