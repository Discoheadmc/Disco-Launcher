<template>
  <Hint
    v-if="showDropHint"
    icon="save_alt"
    :text="t('login.dropHint').toString()"
    class="text-lg font-medium tracking-wide drop-shadow-md"
  />
  <div
    v-else
    class="login-form-container mx-auto w-full max-w-md px-6 pb-6 flex flex-col"
  >
    <!-- Method cards: pick the sign-in method. Selection only swaps the form. -->
    <div
      class="login-methods"
      :class="{ 'login-methods--has-custom': !!customMethod }"
      role="radiogroup"
      :aria-label="t('login.method')"
      @keydown="onMethodsKeydown"
    >
      <button
        v-for="m of methods"
        :key="m.authority"
        type="button"
        class="login-method"
        :class="{ 'login-method--active': authority === m.authority }"
        role="radio"
        :aria-checked="authority === m.authority"
        :tabindex="authority === m.authority ? 0 : -1"
        :data-testid="'login-method-' + m.id"
        @click="authority = m.authority"
      >
        <v-icon size="20">{{ m.icon }}</v-icon>
        <span class="login-method__name">{{ m.name }}</span>
        <span class="login-method__desc">{{ m.desc }}</span>
      </button>
      <button
        v-if="customMethod"
        type="button"
        class="login-method login-method--active"
        role="radio"
        aria-checked="true"
        tabindex="-1"
        data-testid="login-method-custom"
      >
        <v-icon size="20">dns</v-icon>
        <span class="login-method__name">{{ customMethod.name }}</span>
        <span class="login-method__desc">{{ customMethod.desc }}</span>
      </button>
    </div>
    <div class="login-methods__footer">
      <a
        class="login-link"
        href="javascript:void(0)"
        data-testid="login-other-server"
        @click.prevent="$emit('add-service')"
      >
        {{ t('userService.manageServices') }}
      </a>
    </div>

    <!-- Form area keeps a stable height across methods -->
    <div class="login-form-body">
      <div
        v-if="isOffline"
        class="login-hint"
        data-testid="offline-hint"
      >
        {{ t('userServices.offline.hint') }}
      </div>
      <div
        v-else-if="isElyBy"
        class="login-hint"
        data-testid="elyby-hint"
      >
        {{ t('userServices.elyby.hint') }}
      </div>
      <div
        v-else-if="authority === AUTHORITY_MICROSOFT"
        class="login-hint"
        data-testid="microsoft-hint"
      >
        {{ t('userServices.microsoft.description') }}
      </div>

      <template v-if="authority === AUTHORITY_MICROSOFT">
        <v-btn
          block
          size="x-large"
          color="primary"
          variant="flat"
          class="font-medium"
          :loading="isLogining"
          data-testid="login-submit"
          @click="onLogin"
        >
          <template v-if="!isLogining">
            {{ t('login.signInMicrosoft') }}
          </template>
          <template v-else>
            {{ t('shared.cancel') }}
          </template>
        </v-btn>
        <v-checkbox
          v-if="allowDeviceCode"
          v-model="data.useDeviceCode"
          density="compact"
          hide-details
          color="primary"
          class="mt-2"
          :label="t('userServices.microsoft.useDeviceCode')"
        />
        <v-text-field
          v-if="data.useDeviceCode"
          v-model="data.username"
          data-testid="login-username"
          class="mt-2"
          prepend-inner-icon="person"
          variant="outlined"
          density="comfortable"
          rounded="sm"
          required
          :type="streamerMode ? 'password' : 'text'"
          :label="getUserServiceAccount(authority)"
          :rules="usernameRules"
          :error="!!errorMessage"
          hide-details="auto"
          @update:model-value="error = undefined"
        />
        <v-text-field
          v-if="data.useDeviceCode && !data.password"
          v-model="data.password"
          data-testid="login-password"
          class="mt-2"
          prepend-inner-icon="lock"
          variant="outlined"
          density="comfortable"
          rounded="sm"
          readonly
          :label="t('userServices.microsoft.deviceCodeHint')"
        />
      </template>

      <template v-else>
        <v-combobox
          v-if="!streamerMode"
          ref="accountInput"
          class="flex-grow-0"
          v-model="data.username"
          data-testid="login-username"
          :items="history"
          prepend-inner-icon="person"
          variant="outlined"
          density="comfortable"
          rounded="sm"
          required
          :label="getUserServiceAccount(authority)"
          :rules="usernameRules"
          :error="!!errorMessage"
          hide-details="auto"
          @update:model-value="error = undefined"
          @keypress="error = undefined"
          @keypress.enter="onLogin"
        />
        <v-text-field
          v-else
          ref="accountInput"
          class="flex-grow-0"
          v-model="data.username"
          data-testid="login-username"
          prepend-inner-icon="person"
          variant="outlined"
          density="comfortable"
          rounded="sm"
          required
          type="password"
          :label="getUserServiceAccount(authority)"
          :rules="usernameRules"
          :error="!!errorMessage"
          hide-details="auto"
          @update:model-value="error = undefined"
          @keypress="error = undefined"
          @keypress.enter="onLogin"
        />
        <v-text-field
          v-if="!isOffline"
          v-model="data.password"
          data-testid="login-password"
          class="flex-grow-0"
          prepend-inner-icon="lock"
          variant="outlined"
          density="comfortable"
          rounded="sm"
          :type="data.showPassword ? 'text' : 'password'"
          required
          :label="passwordLabel"
          :rules="passwordRules"
          :error="!!errorMessage"
          hide-details="auto"
          @update:model-value="error = undefined"
          @keypress.enter="onLogin"
        >
          <template #append-inner>
            <v-icon
              class="cursor-pointer"
              :aria-label="t(data.showPassword ? 'userServices.hidePassword' : 'userServices.showPassword')"
              @click.stop="data.showPassword = !data.showPassword"
            >
              {{ data.showPassword ? 'visibility_off' : 'visibility' }}
            </v-icon>
          </template>
        </v-text-field>
      </template>

      <v-alert
        v-if="errorMessage"
        density="compact"
        variant="tonal"
        color="error"
        rounded="sm"
        class="text-left text-sm mt-2 min-h-[min-content]"
      >
        {{ errorMessage }}
      </v-alert>

      <div class="flex-grow" />

      <template v-if="authority !== AUTHORITY_MICROSOFT">
        <v-btn
          block
          size="x-large"
          color="primary"
          variant="flat"
          class="font-medium mt-4"
          :loading="isLogining"
          :prepend-icon="isLogining ? undefined : 'login'"
          data-testid="login-submit"
          @click="onLogin"
        >
          <template v-if="!isLogining">
            {{ isOffline ? t('login.createAccount') : t('login.login') }}
          </template>
          <template v-else>
            {{ t('shared.cancel') }}
          </template>
        </v-btn>
      </template>

      <v-alert
        v-if="data.verificationUri"
        density="compact"
        variant="tonal"
        color="info"
        rounded="sm"
        class="mt-3 text-left border border-info/30 min-h-[min-content]"
      >
        <a
          :href="data.verificationUri"
          target="browser"
          class="text-info underline break-all text-sm font-medium hover:text-info-dark transition-colors"
        >
          {{ t('login.manualLoginUrl') }}
        </a>
      </v-alert>
    </div>

    <div class="mt-4 flex flex-col gap-2 items-center text-sm font-medium">
      <div
        v-if="errorMessage && isMicrosoftAuthError"
        class="flex flex-col gap-2 rounded p-3 text-sm text-left border w-full"
        style="
          background: rgba(var(--v-theme-error), 0.08);
          border-color: rgba(var(--v-theme-error), 0.2);
        "
        data-testid="microsoft-error-help"
      >
        <div class="text-xs opacity-90 font-medium">
          {{ t('loginError.xboxErrorGuideHint') }}
        </div>
        <div class="flex flex-col gap-1.5 pt-1">
          <a
            target="browser"
            href="https://discord.gg/xU9rNDxNQf"
            class="flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
          >
            <v-icon size="14">xmcl:discord</v-icon>
            {{ t('loginError.openDiscordSupport') }}
          </a>
        </div>
      </div>
      <template v-if="isElyBy">
        <a
          target="browser"
          href="https://ely.by/authorization/login"
          class="login-link"
        >
          {{ t('userServices.elyby.createAccount') }}
        </a>
        <a
          target="browser"
          href="https://account.ely.by/authorization/restore"
          class="login-link"
        >
          {{ t('userServices.elyby.forgetPassword') }}
        </a>
      </template>
      <a
        v-else-if="!isOffline && authority !== AUTHORITY_MICROSOFT"
        target="browser"
        class="login-link"
        :href="signUpLink"
      >
        {{ t('login.signup') }}
      </a>
      <div
        v-if="signUpLink && authority === AUTHORITY_MICROSOFT"
        class="flex items-center gap-3 flex-wrap justify-center py-2 px-4 rounded border w-full"
        style="
          background: rgba(var(--v-theme-on-surface), 0.03);
          border-color: rgba(var(--v-theme-on-surface), 0.08);
        "
      >
        <a
          target="browser"
          :href="signUpLink"
          class="hover:underline transition-colors opacity-70 hover:opacity-100"
          style="color: rgba(var(--v-theme-on-surface), 0.8)"
        >
          {{ t('login.signupDescription') }}
          {{ t('login.signup') }}
        </a>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Hint from '@/components/Hint.vue'
import { useRefreshable, useService } from '@/composables'
import { useLocalStorage } from '@vueuse/core'
import { injection } from '@/util/inject'
import {
  AUTHORITY_DEV,
  AUTHORITY_MICROSOFT,
  AUTHORITY_MOJANG,
  UserException,
  UserServiceKey,
  isException,
} from '@xmcl/runtime-api'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useNotifier } from '@/composables/notifier'
import { useAccountSystemHistory } from '../composables/login'
import { kUserContext, useLoginValidation } from '../composables/user'
import { kSupportedAuthorityMetadata } from '@/composables/yggrasil'

const { authority, history } = useAccountSystemHistory()
const { data: services } = injection(kSupportedAuthorityMetadata)

const props = defineProps<{
  inside: boolean
  options?: {
    username?: string
    password?: string
    microsoftUrl?: string
    authority?: string
    error?: string
  }
}>()

const emit = defineEmits(['seed', 'login', 'add-service'])
const streamerMode = inject('streamerMode', useLocalStorage('streamerMode', false, { writeDefaults: false }))

const { t } = useI18n()
const { select } = injection(kUserContext)
const { login, abortLogin, on } = useService(UserServiceKey)

// Ely.by authority (the preset shipped with the Yggdrasil registry).
const ELYBY_AUTHORITY = 'https://authserver.ely.by/api/authlib-injector'

// Shared data
const data = reactive({
  username: '',
  password: '',
  uuid: '',
  useDeviceCode: false,
  verificationUri: '',
  showPassword: false,
})
const isOffline = computed(() => authority.value === AUTHORITY_DEV)
const isElyBy = computed(() => authority.value === ELYBY_AUTHORITY)
const isLogining = ref(false)

// Label
const getUserServiceAccount = (serv: string) => {
  if (serv === AUTHORITY_MICROSOFT) return t('userServices.microsoft.account')
  if (serv === AUTHORITY_MOJANG) return t('userServices.mojang.account')
  if (serv === AUTHORITY_DEV) return t('userServices.offline.account')
  return t('userServices.yggdrasil.account')
}

// Method cards (built-ins only; custom servers live behind "Other server")
const methods = computed(() => [
  {
    id: 'microsoft',
    authority: AUTHORITY_MICROSOFT,
    name: t('userServices.microsoft.name'),
    desc: t('userServices.microsoft.description'),
    icon: 'microsoft',
  },
  {
    id: 'elyby',
    authority: ELYBY_AUTHORITY,
    name: t('userServices.elyby.name'),
    desc: t('userServices.elyby.description'),
    icon: 'public',
  },
  {
    id: 'offline',
    authority: AUTHORITY_DEV,
    name: t('userServices.offline.name'),
    desc: t('userServices.offline.description'),
    icon: 'wifi_off',
  },
])

// Sign up link
const signUpLink = computed(() => {
  if (authority.value === AUTHORITY_MICROSOFT) return 'https://signup.live.com/signup'
  if (isElyBy.value) return 'https://ely.by/authorization/login'
  return ''
})

// Keyboard navigation for the method radiogroup: arrows move the selection
// (and the focus) between the built-in methods, wrapping at both ends. The
// custom "Other server" card is only a mirror of the current choice, so it is
// skipped; leaving it re-selects the first built-in method.
function onMethodsKeydown(event: KeyboardEvent) {
  const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
  const backward = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
  if (!forward && !backward) return
  event.preventDefault()
  const list = methods.value
  const current = list.findIndex(m => m.authority === authority.value)
  // A custom authority (not in the list) counts as "before the first item".
  const from = current === -1 ? (forward ? -1 : 0) : current
  const next = (from + (forward ? 1 : -1) + list.length) % list.length
  const target = list[next]
  if (!target) return
  authority.value = target.authority
  nextTick(() => {
    const el = document.querySelector(`[data-testid="login-method-${target.id}"]`) as HTMLElement | null
    el?.focus()
  })
}

// A custom third-party server picked through "Other server" shows up as an
// extra (always selected) card so the current choice is visible.
const customMethod = computed(() => {
  const a = authority.value
  if (!a || a === AUTHORITY_MICROSOFT || a === AUTHORITY_DEV || a === ELYBY_AUTHORITY) {
    return undefined
  }
  let host = a
  try { host = new URL(a).host } catch { /* keep as-is */ }
  const meta = services.value?.find((s) => s.authority === a)
  return {
    name: meta?.authlibInjector?.meta?.serverName ?? host,
    desc: host,
  }
})

// Password data
const allowDeviceCode = computed(() => false)
const passwordLabel = computed(() => {
  if (data.useDeviceCode) return t('userServices.microsoft.deviceCode')
  if (authority.value === AUTHORITY_MICROSOFT) return t('userServices.microsoft.password')
  if (authority.value === AUTHORITY_DEV) return t('userServices.offline.password')
  return t('userServices.yggdrasil.password')
})

// Event handler
on('microsoft-authorize-url', (url) => {
  data.verificationUri = url
})
on('device-code', (code) => {
  data.password = code.userCode
  data.verificationUri = code.verificationUri
})

// Rules
const { usernameRules, passwordRules } = useLoginValidation(computed(() => false), isOffline)

// Login Error
const getUserException = (value: unknown): UserException['exception'] | undefined => {
  if (isException(UserException, value)) return value.exception
  if (value && typeof value === 'object' && 'exception' in value) {
    const exception = (value as { exception?: unknown }).exception
    if (exception && typeof exception === 'object' && 'type' in exception && typeof exception.type === 'string') {
      return exception as UserException['exception']
    }
  }
  return undefined
}

const microsoftProfileFetchErrorMessage = 'Failed to get Microsoft account game profile'
const isMinecraftProfileNotFoundError = (value: unknown) => {
  const exception = getUserException(value)
  if (exception) {
    return exception.type === 'fetchMinecraftProfileFailed' && exception.errorType === 'ProfileNotFoundError'
  }
  return value !== null
    && typeof value === 'object'
    && 'message' in value
    && value.message === microsoftProfileFetchErrorMessage
}

const errorMessage = computed(() => {
  const e = error.value as any
  // Prefer the structured `exception` payload for classification. `isException`
  // matches by class name, which can be lost or renamed when the UserException
  // is serialized across the IPC boundary or through minified bundles. When
  // that happens a classified error (e.g. a child-account Xbox failure) would
  // otherwise fall through and leak its raw, untranslated internal message to
  // the user. Detect the payload structurally so the friendly, localized
  // message is always shown when a known exception type is present.
  if (isMinecraftProfileNotFoundError(e)) {
    return t('loginError.noProfileForNewUser')
  }
  const exception = getUserException(e)
  if (exception) {
    if (exception.type === 'loginInvalidCredentials') {
      return t('loginError.invalidCredentials')
    }
    if (exception.type === 'loginInternetNotConnected') {
      return t('loginError.badNetworkOrServer')
    }
    if (exception.type === 'loginTwoFactorRequired') {
      return t('userServices.elyby.twoFactorRequired')
    }
    if (exception.type === 'loginGeneral') {
      if (e.message) {
        return e.message
      }
      return t('loginError.requestFailed')
    }
    if (exception.type === 'fetchMinecraftProfileFailed') {
      return t('loginError.fetchMinecraftProfileFailed', {
        reason: `${exception.errorType}, ${exception.developerMessage}`,
      })
    }
    if (exception.type === 'userCheckGameOwnershipFailed') {
      return t('loginError.checkOwnershipFailed')
    }
    if (exception.type === 'userExchangeXboxTokenFailed') {
      switch (exception.reason) {
        case 'CHILD_ACCOUNT':
          return t('loginError.loginXboxChildAccount', { url: 'https://account.microsoft.com/family/' })
        case 'NO_XBOX_PROFILE':
        case 'NO_ACCOUNT':
          return t('loginError.loginXboxNoXboxProfile', { url: 'https://account.xbox.com/' })
        case 'ADULT_VERIFICATION_REQUIRED':
          return t('loginError.loginXboxAdultVerification', { url: exception.xErrRedirect ?? '' })
        case 'REGION_LOCKED':
          return t('loginError.loginXboxRegionLocked')
        case 'BANNED':
          return t('loginError.loginXboxBanned')
        case 'BAD_AGE':
          return t('loginError.loginXboxAgeRestricted')
        case 'BAD_XSTS':
          return t('loginError.loginXboxBadXsts')
      }
      if (typeof exception.xErr === 'number') {
        return t('loginError.loginXboxFailedWithCode', { code: exception.xErr })
      }
      return t('loginError.loginXboxFailed')
    }
    if (exception.type === 'userLoginMinecraftByXboxFailed') {
      const { status, retryAfter, reason } = exception
      if (reason === 'ACCOUNT_SUSPENDED') {
        return t('loginError.loginXboxBanned')
      }
      if (status === 429) {
        const retrySeconds = typeof retryAfter === 'number' ? Math.ceil(retryAfter / 1000) : undefined
        return retrySeconds
          ? t('loginError.loginMinecraftByXboxRateLimitedWithRetry', { seconds: retrySeconds })
          : t('loginError.loginMinecraftByXboxRateLimited')
      }
      if (typeof status === 'number' && status >= 500) {
        return t('loginError.loginMinecraftByXboxServerError', { status })
      }
      if (typeof status === 'number') {
        return t('loginError.loginMinecraftByXboxStatus', { status })
      }
      return t('loginError.loginMinecraftByXboxFailed')
    }
    if (exception.type === 'loginReset') {
      return t('loginError.connectionReset')
    }
    if (exception.type === 'loginTimeout') {
      return t('loginError.timeout')
    }
    if (exception.type === 'userAcquireMicrosoftTokenFailed') {
      if (exception.reason === 'USER_CANCELED') {
        return t('loginError.loginCanceled')
      }
      if (exception.reason === 'NETWORK_ERROR') {
        return t('loginError.badNetworkOrServer')
      }
      return t('loginError.acquireMicrosoftTokenFailed')
    }

    if (e.message) {
      return e.message
    }
  }

  if (e && typeof (e as Error).message === 'string') {
    return (e as Error).message
  }

  return e ? t('loginError.requestFailed') : ''
})

// Login
const accountInput: Ref<any> = ref(null)
const { refresh: onLogin, error } = useRefreshable(async () => {
  error.value = undefined
  accountInput.value?.blur()
  await nextTick() // wait a tick to make sure username updated.
  if (isLogining.value) {
    await abortLogin()
    return
  }

  if (authority.value === AUTHORITY_MICROSOFT && !data.useDeviceCode) {
    isLogining.value = true
    const profile = await login({
      username: '',
      password: '',
      authority: authority.value,
      properties: { mode: '', uuid: data.uuid },
    }).finally(() => {
      isLogining.value = false
    })
    select(profile.id)
    emit('login', profile)
    return
  }

  for (const rule of usernameRules.value) {
    const err = rule(data.username)
    if (err !== true) {
      throw new Error(typeof err === 'string' ? err : 'Validation failed')
    }
  }

  if (!isOffline.value) {
    for (const rule of passwordRules) {
      const err = rule(data.password)
      if (err !== true) {
        throw new Error(typeof err === 'string' ? err : 'Validation failed')
      }
    }
  }

  const index = history.value.indexOf(data.username)
  if (index === -1) {
    history.value = [data.username, ...history.value]
  }
  isLogining.value = true
  const profile = await login({
    username: data.username,
    password: data.password,
    authority: authority.value,
    properties: {
      mode: data.useDeviceCode ? 'device' : '',
      uuid: data.uuid,
    },
  }).finally(() => {
    isLogining.value = false
  })
  select(profile.id)
  emit('login', profile)
})

const isMicrosoftAuthError = computed(() => {
  if (authority.value === AUTHORITY_MICROSOFT && error.value) return true
  if (!error.value) return false
  const e = error.value as any
  const type = e?.exception?.type
  if (
    type === 'userExchangeXboxTokenFailed' ||
    type === 'userLoginMinecraftByXboxFailed' ||
    type === 'userAcquireMicrosoftTokenFailed'
  ) {
    return true
  }
  const str = (e?.message || e?.exception?.message || String(e || '')).toLowerCase()
  return (
    str.includes('xbox') ||
    str.includes('microsoft') ||
    str.includes('canceled') ||
    str.includes('cancelled') ||
    str.includes('xerr') ||
    str.includes('exchange')
  )
})

const { notify } = useNotifier()

watch(error, (err) => {
  if (err && isMicrosoftAuthError.value) {
    notify({
      level: 'error',
      title: errorMessage.value || t('loginError.requestFailed'),
      body: t('loginError.xboxErrorGuideHint'),
      key: 'microsoft-login-error-help',
      operations: [
        {
          text: t('loginError.openDiscordSupport'),
          icon: 'xmcl:discord',
          handler() {
            window.open('https://discord.gg/xU9rNDxNQf', 'browser')
          },
        },
      ],
    })
  }
})

watch(authority, () => {
  emit('seed')
})

// Hint state
const showDropHint = computed(() => false)

// Reset
watch(
  () => props.options,
  (options) => {
    if (!options) {
      data.username = history.value[0] ?? ''
      data.password = ''
      data.verificationUri = ''
      data.showPassword = false
      error.value = undefined
    } else {
      data.username = options?.username ?? data.username
      data.verificationUri = ''
      authority.value = options?.authority ?? authority.value
      error.value = undefined
    }
  },
  { immediate: true },
)
</script>

<style scoped>
.login-form-container {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.login-form-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 240px;
}

.login-methods {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.login-method {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px 10px 8px;
  border: 2px solid rgba(var(--v-theme-on-surface), 0.15);
  border-radius: 0;
  background: rgba(var(--v-theme-on-surface), 0.04);
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
  text-align: left;
  min-width: 0;
}

.login-method--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.12);
}

.login-method:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.login-method__name {
  font-size: 0.85rem;
  font-weight: 600;
}

.login-method__desc {
  font-size: 0.7rem;
  line-height: 1.25;
  opacity: 0.7;
}

.login-methods__footer {
  display: flex;
  justify-content: flex-end;
}

.login-link {
  font-size: 0.8rem;
  opacity: 0.75;
  cursor: pointer;
}

.login-link:hover {
  opacity: 1;
  text-decoration: underline;
}

.login-hint {
  font-size: 0.75rem;
  line-height: 1.4;
  opacity: 0.75;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  background: rgba(var(--v-theme-on-surface), 0.03);
  padding: 8px 10px;
}
</style>