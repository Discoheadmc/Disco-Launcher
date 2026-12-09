import { GameProfileAndTexture, UserProfile } from './user.schema'

export interface UserGameProfile extends Omit<UserProfile, 'profiles'>, GameProfileAndTexture {
  userId: string
  id: string
}

export const EMPTY_USER = Object.freeze({ id: '', username: '', profileService: '', authService: '', accessToken: '', profiles: [], properties: {} })
export const EMPTY_GAME_PROFILE = Object.freeze({ id: '', name: '', textures: { SKIN: { url: '' } } })

export function normalizeUserId(userId: string, authority: string) {
  try {
    // eslint-disable-next-line no-new
    new URL(userId)
    return userId
  } catch {
    const auth = new URL(authority)
    auth.username = userId
    return auth.toString()
  }
}
export interface LauncherAccountsJsonSchema {
  accounts: {
    [localId: string]: {
      accessToken: string
      accessTokenExpiresAt: string
      avatar?: string

      eligibleForMigration: boolean
      hasMultipleProfiles: boolean
      legacy: boolean

      localId: string

      minecraftProfile?: {
        id: string
        name: string
      }

      persistent: boolean
      remoteId: string
      type: 'Mojang' | 'Xbox'
      userProperites: any[]
      username: string
    }
  }
  activeAccountLocalId: string
  mojangClientToken: string
}
