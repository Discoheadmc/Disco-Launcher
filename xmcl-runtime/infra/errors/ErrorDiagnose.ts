import { LauncherApp } from '~/app'
import { kSettings } from '~/settings'
import { isSystemError } from '@xmcl/utils'

export class ErrorDiagnose {
  #foundDiskFullError: boolean = false
  #sqlDiskIOError: boolean = false
  #noPermissionCount = 0
  #databaseLockedCount = 0

  constructor(private app: LauncherApp) {}

  async #markNoSpace() {
    const settings = await this.app.registry.get(kSettings)
    settings.diskFullErrorSet(true)
  }

  get sqlDiskIOError() {
    return this.#sqlDiskIOError
  }

  processError(e: Error): boolean {
    const code = (e as any).code
    const isSqliteError =
      e.name === 'SQLite3Error' || code === 'ERR_SQLITE_ERROR' || code === 'ERR_INVALID_STATE'
    if (isSqliteError) {
      if ((e as any).isDisposed) {
        return true
      }
      const message = e.message.toLowerCase()
      if (
        message === 'database already closed' ||
        message === 'database is not open' ||
        message === 'unable to open database file'
      ) {
        return true
      }
      if (message.startsWith('disk i/o error')) {
        this.#sqlDiskIOError = true
      }
      return this.#foundDiskFullError
    }
    if (isSystemError(e) && e.code === 'ENOSPC') {
      if (!this.#foundDiskFullError) {
        return true
      }
      this.#foundDiskFullError = true
      this.#markNoSpace()
    }
    if ((e as any).name === 'InstallInstanceFilesError' && isSystemError(e) &&
        (e.code === 'ENOENT' || e.code === 'EPERM' || e.code === 'EBUSY') &&
        /\.install-profile/.test(e.message)) {
      return true
    }
    if ((e as any).name === 'InstanceInstallWatcherError') {
      return true
    }
    if ((e as any).name === 'InstanceDuplicatePartialError') {
      return true
    }
    if (e.name === 'Error' && isSystemError(e) &&
        (e.code === 'EPERM' || e.code === 'EBUSY' || e.code === 'EACCES' || e.code === 'ENOENT') &&
        /\.install-profile/.test(e.message)) {
      return true
    }
    if (isSystemError(e) && e.code === 'EPERM') {
      this.#noPermissionCount++
      return this.#noPermissionCount > 3
    }
    if (isSystemError(e) && (e.code === 'EBUSY' || e.code === 'EEXIST' ||
        e.code === 'EINVAL' || e.code === 'EROFS' || e.code === 'EIO' ||
        e.code === 'UNKNOWN')) {
      this.#noPermissionCount++
      return this.#noPermissionCount > 3
    }
    if (e.name === 'SQLite3Error' && e.message === 'database is locked') {
      this.#databaseLockedCount++
      return this.#databaseLockedCount > 3
    }
    if (e.name === 'WatchCanceledError') {
      return true
    }
    if (e instanceof TypeError && e.message.startsWith('fetch failed')) {
      return true
    }
    if (e.name === 'ClientAuthError' && /\b(network_error|Network request failed)\b/.test(e.message)) {
      return true
    }
    if (e.name === 'ClientAuthError' && /\b(device_code_expired|endpoints_resolution_error|interaction_required|user_cancel(?:led|ed))\b/.test(e.message)) {
      return true
    }
    if (e.name === 'ProfileNotFoundError') {
      return true
    }
    if (e.name === 'MicrosoftMinecraftXboxLoginError' && /\bACCOUNT_SUSPENDED\b/.test(e.message)) {
      return true
    }
    if (e instanceof TypeError && (e as any).code === 'ERR_INVALID_STATE') {
      return true
    }

    if (e.name === 'AuthCodeTimeoutError') {
      return true
    }
    if (e.name === 'UserAuthenticationError') {
      return true
    }
    if (e.name === 'MojangFriendsError' && /\b429\b/.test(e.message)) {
      return true
    }
    if (e.name === 'MicrosoftOAuthSlientFailed') {
      return true
    }
    if (e.name === 'AbortError' || e.message === 'The operation was aborted' || e.message === 'This operation was aborted') {
      return true
    }
    if (e.name === 'MissingVersionJson') {
      return true
    }
    if (e.name === 'OptifineInstallError' && /ENOENT/.test(e.message)) {
      return true
    }
    if (e.name === 'InstanceDeleteError' && isSystemError(e) && (e.code === 'EBUSY' || e.code === 'ENOTEMPTY')) {
      return true
    }
    if (e.name === 'MicrosoftOLoginMicrosoftError' && typeof e.message === 'string' &&
        /\b(access_denied|server_error|invalid_request|consent_required|interaction_required|login_required|user_cancel(?:led|ed))\b/.test(e.message)) {
      return true
    }
    if (typeof e.message === 'string' && /^Failed to open:.*\(0x[0-9A-Fa-f]+\)/.test(e.message)) {
      return true
    }
    if (e.name === 'BadInstance') {
      return true
    }
    if (e.name === 'InvalidZipFile' || e.name === 'InvalidZipFileError') {
      return true
    }
    const thirdPartyName = e.name === 'ModerinthApiError' || e.name === 'ModrinthApiError' ||
      e.name === 'CurseforgeApiError' || e.name === 'MojangFriendsError' ||
      e.name === 'YggdrasilError' || e.name === 'MojangApiError'
    if (thirdPartyName && typeof e.message === 'string' &&
        /\b(?:Status=)?5\d{2}\b/.test(e.message)) {
      return true
    }
    if (e.name === 'UpdateError') {
      const msg = typeof e.message === 'string' ? e.message : ''
      const has5xx = /\b(?:Status=)?(?:502|503|504)\b/.test(msg)
      const NET_CODES = ['ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'ECONNREFUSED']
      const isNetworkCause = (err: any): boolean => {
        if (!err) return false
        if (typeof err.code === 'string' && NET_CODES.includes(err.code)) return true
        if (typeof err.message === 'string' &&
            new RegExp(`(?:${NET_CODES.join('|')})`).test(err.message)) return true
        return isNetworkCause(err.cause)
      }
      if (has5xx || isNetworkCause(e)) {
        return true
      }
    }
    return false
  }
}
