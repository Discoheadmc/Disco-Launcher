import { readFile } from 'fs-extra'
import { join } from 'path'

export interface LauncherProfile {
  profiles: {
    [name: string]: {
      name: string
      type: string
      gameDir: string
      javaDir: string
      javaArgs: string
      lastVersionId: string
      icon: string
      created: string
      lastUsed: string
    }
  }
  clientToken: string
  authenticationDatabase: {
    [uuid: string]: {
      accessToken: string
      username: string
      profiles: {
        [uuid: string]: {
          displayName: string
        }
      }
      properties: object[]
    }
  }
  settings: {}
  selectedUser: {
    account: string
    profile: string
  }
}

export async function readLaunchProfile(minecraft: string) {
  const profilePath = join(minecraft, 'launcher_profiles.json')
  const profile: LauncherProfile = JSON.parse(await readFile(profilePath, 'utf8'))
  return profile
}
