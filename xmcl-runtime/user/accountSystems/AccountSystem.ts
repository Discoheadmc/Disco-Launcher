import { LoginOptions, UserProfile, GameProfileAndTexture, SkinPayload, RefreshUserOptions, AuthorityMetadata } from '@xmcl/runtime-api'

export interface UserAccountSystem {
  login(options: LoginOptions, abortSignal: AbortSignal): Promise<UserProfile>
  refresh(userProfile: UserProfile, signal: AbortSignal, options: RefreshUserOptions): Promise<UserProfile>
  setSkin(userProfile: UserProfile, gameProfile: GameProfileAndTexture, payload: SkinPayload, signal: AbortSignal): Promise<UserProfile>

  getSupporetedAuthorityMetadata(allowThirdparty: boolean): AuthorityMetadata[]
}
