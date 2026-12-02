import type { GameProfile } from '@xmcl/user'
import { Exception } from '../entities/exception'
import type { GameProfileAndTexture, UserProfile } from '../entities/user.schema'
import type { AuthlibInjectorApiProfile } from '../entities/yggdrasil.schema'
import type { GenericEventEmitter } from '../events'
import type { SharedState } from '../util/SharedState'
import type { ServiceKey } from './Service'

export interface RefreshSkinOptions {
  gameProfileId?: string
  userId?: string
  force?: boolean
}

export interface LoginOptions {
  username: string
  password?: string
  authority: string
  properties?: Record<string, string>
}

export type SkinPayload = Pick<UploadSkinOptions, 'skin' | 'cape'>

export interface UploadSkinOptions {
  gameProfileId?: string
  userId: string
  skin?: {
    url: string
    slim: boolean
  } | null
  cape?: string
}

export interface SaveSkinOptions {
  url: string
  path: string
}

export interface SwitchProfileOptions {
  userId: string
  profileId: string
}

interface UserServiceEventMap {
  'user-login': string
  'user-login-success': UserProfile
  'user-refresh-success': UserProfile
  'error': UserException
  'auth-profile-added': string
  'microsoft-authorize-url': string
  'device-code': {
    userCode: string
    deviceCode: string
    verificationUri: string
    expiresIn: number
    interval: number
    message: string
  }
}

export class UserState {
  users: Record<string, UserProfile> = {}

  userData(data: { users: Record<string, UserProfile> }) {
    this.users = data.users
  }

  gameProfileUpdate({ profile, userId }: { userId: string; profile: (GameProfileAndTexture | GameProfile) }) {
    const userProfile = this.users[userId]
    if (profile.id in userProfile.profiles) {
      const instance = { textures: { SKIN: { url: '' } }, ...profile }
      userProfile.profiles[profile.id] = instance
    } else {
      userProfile.profiles[profile.id] = {
        textures: { SKIN: { url: '' } },
        ...profile,
      }
    }
  }

  userProfileRemove(userId: string) {
    delete this.users[userId]
  }

  userProfile(user: UserProfile) {
    if (this.users[user.id]) {
      const current = this.users[user.id]
      current.avatar = user.avatar
      current.expiredAt = user.expiredAt
      current.profiles = user.profiles
      current.username = user.username
      current.selectedProfile = user.selectedProfile
      current.invalidated = user.invalidated
    } else {
      this.users[user.id] = user
    }
  }
}

export interface RefreshUserOptions {
  silent?: boolean
  force?: boolean
  validate?: boolean
}

export interface UserService extends GenericEventEmitter<UserServiceEventMap> {
  getUserState(): Promise<SharedState<UserState>>
  refreshUser(userId: string, options?: RefreshUserOptions): Promise<UserProfile>
  uploadSkin(options: UploadSkinOptions): Promise<void>
  saveSkin(options: SaveSkinOptions): Promise<void>
  removeUser(userProfile: UserProfile): Promise<void>
  selectUserGameProfile(userProfile: UserProfile, gameProfileId: string): Promise<void>
  removeUserGameProfile(userProfile: UserProfile, gameProfileId: string): Promise<void>
  login(options: LoginOptions): Promise<UserProfile>
  abortLogin(): Promise<void>
  abortRefresh(): Promise<void>
  getSupportedAuthorityMetadata(): Promise<AuthorityMetadata[]>
  addYggdrasilService(url: string): Promise<void>
  removeYggdrasilService(url: string): Promise<void>

  loginModrinth(invalidate?: boolean): Promise<void>

  hasModrinthToken(): Promise<boolean>
}

export interface AuthorityMetadata {
  authority: string
  kind: 'builtin' | 'yggdrasil'
  authlibInjector?: AuthlibInjectorApiProfile
  favicon?: string
  flow: Array<'grant-code' | 'device-code' | 'password' | 'anonymous'>
  emailOnly?: boolean
}

export const UserServiceKey: ServiceKey<UserService> = 'UserService'

export type UserExceptions = {
  type: 'loginInternetNotConnected' | 'loginInvalidCredentials' | 'loginGeneral' | 'loginTimeout' | 'loginReset'
  /**
   * The auth server (e.g. Ely.by) requires a two-factor token. The launcher
   * shows a hint to append it to the password as `password:token`, per the
   * official Ely.by documentation.
   */
  | 'loginTwoFactorRequired'
} | {
  type: 'userAcquireMicrosoftTokenFailed'
  reason?: 'USER_CANCELED' | 'NETWORK_ERROR'
} | {
  type: 'userExchangeXboxTokenFailed'
  reason?: 'NO_ACCOUNT' | 'BAD_AGE' | 'BAD_XSTS'
    | 'NO_XBOX_PROFILE'
    | 'CHILD_ACCOUNT'
    | 'ADULT_VERIFICATION_REQUIRED'
    | 'REGION_LOCKED'
    | 'BANNED'
    | 'RATE_LIMITED'
    | 'TIMEOUT'
  xErr?: number
  xErrMessage?: string
  xErrRedirect?: string
} | {
  type: 'userLoginMinecraftByXboxFailed'
  status?: number
  statusBody?: string
  retryable?: boolean
  retryAfter?: number
  reason?: 'ACCOUNT_SUSPENDED'
} | {
  type: 'userCheckGameOwnershipFailed'
} | {
  type: 'fetchMinecraftProfileFailed'
  errorType: 'NOT_FOUND' | string
  error: string | 'NOT_FOUND'
  errorMessage: string
  developerMessage: string
} | {
  type: 'userAccessTokenExpired'
} | {
  type: 'userSetSkinFailed'
  reason: 'INVALID_IMAGE' | 'REQUEST_REJECTED'
} | {
  type: 'loginServiceNotSupported'
  authority: string
}

export class UserException extends Exception<UserExceptions> { }
