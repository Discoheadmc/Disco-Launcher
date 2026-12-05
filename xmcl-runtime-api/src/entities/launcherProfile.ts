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
  } | {}
}
