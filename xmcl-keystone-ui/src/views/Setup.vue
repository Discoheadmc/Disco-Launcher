<template>
  <AppMoodBackground
    variant="ambient"
    :animated="false"
    data-testid="setup-root"
    class="setup flex h-full w-full flex-col overflow-hidden select-none"
  >
    <div v-if="data.fetching" class="flex h-full w-full items-center justify-center">
      <v-progress-circular indeterminate color="primary" />
    </div>
    <template v-else>
      <!-- Top bar: logo, product name, version (single source). No beta badge. -->
      <header class="setup-topbar">
        <img class="setup-topbar__logo" src="http://launcher/icons/logoDark" alt="" />
        <span class="setup-topbar__name">Disco Launcher</span>
        <span class="setup-topbar__version">v{{ version }}</span>
      </header>

      <!-- Centered single column -->
      <main class="setup-main">
        <div class="setup-column">
          <!-- Step indicator: Minecraft-slot style squares with numbers/checks -->
          <nav class="setup-steps" :aria-label="t('setup.steps')">
            <template v-for="(s, i) of steps" :key="s.key">
              <span v-if="i > 0" class="setup-steps__line" aria-hidden="true" />
              <div class="setup-step-cell">
                <button
                  type="button"
                  class="setup-step"
                  :class="{
                    'setup-step--done': data.step > s.value,
                    'setup-step--active': data.step === s.value,
                  }"
                  :disabled="data.step <= s.value"
                  :aria-current="data.step === s.value ? 'step' : undefined"
                  @click="goTo(s.value)"
                >
                  <span class="setup-step__num">{{ s.value }}</span>
                  <span class="setup-step__check"><v-icon size="18">check</v-icon></span>
                </button>
                <span class="setup-step-cell__label">{{ s.label }}</span>
              </div>
            </template>
          </nav>
          <div class="setup-steps__count">Step {{ data.step }} / {{ steps.length }}</div>

          <h1 class="setup-title">{{ steps[data.step - 1]?.title }}</h1>
          <p class="setup-subtitle">{{ steps[data.step - 1]?.desc }}</p>

          <div class="setup-body">
            <v-window
              v-model="data.step"
              class="setup-window"
              :touch="false"
              transition="setup-fade"
              reverse-transition="setup-fade"
            >
              <v-window-item :value="1" class="setup-window-item">
                <SetLocale v-model="localeRef" />
              </v-window-item>
              <v-window-item :value="2" class="setup-window-item">
                <SetupAppearance v-model="data.path" class="h-full" :default-path="data.defaultPath" :drives="data.drives" />
              </v-window-item>
              <v-window-item :value="3" class="setup-window-item">
                <SetDataRoot
                  v-model="data.path"
                  class="h-full"
                  :error="data.pathError"
                  :default-path="data.defaultPath"
                  :drives="data.drives"
                />
              </v-window-item>
              <v-window-item :value="4" class="setup-window-item">
                <SetupAccount
                  v-model="data.instancePath"
                  :loading="data.loading"
                  @skip="setup"
                />
              </v-window-item>
            </v-window>
          </div>
        </div>
      </main>

      <SetupFooter
        :prev="data.step !== 1"
        next
        :disabled="data.step === 3 && hasError"
        :loading="data.loading"
        :finish="data.step === 4"
        :finish-hint="t('setup.account.later')"
        @prev="prev"
        @next="data.step === 4 ? setup() : next()"
      />
    </template>
  </AppMoodBackground>
</template>

<script lang="ts" setup>
import AppMoodBackground from '@/components/AppMoodBackground.vue'
import { useService } from '@/composables'
import { kSettingsState } from '@/composables/setting'
import { kTheme } from '@/composables/theme'
import { kEnvironment } from '@/composables/environment'
import { injection } from '@/util/inject'
import { BaseServiceKey, DATA_ROOT_WARNING_CODES, Drive, InvalidDirectoryErrorCode } from '@xmcl/runtime-api'
import SetupAccount from './SetupAccount.vue'
import SetupAppearance from './SetupAppearance.vue'
import SetDataRoot from './SetupDataRoot.vue'
import SetupFooter from './SetupFooter.vue'
import SetLocale from './SetupLocale.vue'
import { computed, onBeforeUnmount, onMounted, provide, reactive, watch } from 'vue'

const emit = defineEmits(['ready'])
const { validateDataDictionary } = useService(BaseServiceKey)

const next = () => {
  data.step = Number(data.step) + 1
}
const prev = () => {
  data.step = Number(data.step) - 1
}
const goTo = (step: number) => {
  if (data.step > step) {
    data.step = step
  }
}

const { locale, t } = useI18n()

const { state } = injection(kSettingsState)

/** Set the language in both the live i18n instance and the persisted setting. */
function applyLocale(value: string) {
  locale.value = value
  if (state.value) {
    state.value.localeSet(value)
  } else {
    const stop = watch(state, (s) => {
      if (s) {
        s.localeSet(value)
        stop()
      }
    })
  }
}

// Disco (setup): the first-run wizard always starts in English, independent of
// the OS locale. Keeping both sources aligned (i18n + persisted setting) is
// what the old flow got wrong: the preset only wrote the UI, so the settings
// sync pulled the language back and the select disagreed with the UI.
const localeRef = computed({
  get: () => locale.value,
  set: (v) => {
    if (v) {
      locale.value = v
      state.value?.localeSet(v)
    }
  },
})

const data = reactive({
  step: 1,
  fetching: true,
  minecraftPath: '',
  instancePath: '',
  path: '',
  pathError: '' as InvalidDirectoryErrorCode,
  defaultPath: '',
  loading: false,
  drives: [] as Drive[],
  theme: 'system',
})
provide('setup', data)
bootstrap.preset().then(({ minecraftPath, defaultPath, drives }) => {
  data.fetching = false
  // English first; the user can still pick any language below. Persist it too,
  // otherwise the settings->i18n sync pulls the hardcoded Turkish default back
  // once the settings state finishes loading.
  applyLocale('en')
  data.minecraftPath = minecraftPath
  data.instancePath = minecraftPath
  data.path = defaultPath
  data.defaultPath = defaultPath
  data.drives = drives
})

const hasError = computed(() => !!data.pathError && !DATA_ROOT_WARNING_CODES.includes(data.pathError))
watch(() => data.path, (newPath) => {
  data.loading = true
  data.pathError = undefined
  validateDataDictionary(newPath).then((reason) => {
    data.loading = false
    if (!reason) {
      data.path = newPath
    } else {
      data.pathError = reason
    }
  })
})

const { currentTheme, saveCurrentTheme } = injection(kTheme)

const updateTheme = (theme: 'dark' | 'system' | 'light') => {
  if (theme === 'system') {
    currentTheme.value.dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  } else if (theme === 'dark') {
    currentTheme.value.dark = true
  } else {
    currentTheme.value.dark = false
  }
}

updateTheme(data.theme as any)

watch(() => data.theme, () => {
  updateTheme(data.theme as any)
})

const env = injection(kEnvironment)
const version = computed(() => env.value?.version ?? '0.0.0')

const steps = computed(() => [
  { key: 'locale', value: 1, label: t('setup.locale.name'), title: t('setup.locale.name'), desc: t('setup.locale.description') },
  { key: 'appearance', value: 2, label: t('setup.appearance.name'), title: t('setup.appearance.name'), desc: t('setup.appearance.description') },
  { key: 'dataRoot', value: 3, label: t('setup.dataRoot.name'), title: t('setup.dataRoot.name'), desc: t('setup.dataRoot.description') },
  { key: 'account', value: 4, label: t('setup.account.name'), title: t('setup.account.name'), desc: t('setup.account.description') },
])

// Keyboard: Enter advances (except while typing), Esc is left to the modals.
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Enter' || e.isComposing) { return }
  const el = e.target as HTMLElement | null
  if (!el) { return }
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable) { return }
  if (el.getAttribute('role') === 'combobox' || el.closest('.v-field')) { return }
  // A focused button already handles Enter itself; don't advance twice.
  if (tag === 'BUTTON' || el.closest('button, a')) { return }
  if (data.step === 4) { finish() } else { next() }
}
onMounted(() => { window.addEventListener('keydown', onKeydown) })
onBeforeUnmount(() => { window.removeEventListener('keydown', onKeydown) })

async function persistInitialTheme() {
  // The wizard mutates `currentTheme` in-place when it picks defaults
  // (dark mode). `useTheme()` does not auto-persist those mutations, so we
  // must explicitly save here — otherwise the first launch would start from
  // the wrong mode. The animated Halo background is deliberately NOT the
  // first-run default any more: it is a heavy WebGL effect that users
  // reported appearing out of nowhere right after installing the launcher.
  // It stays available in Görünüm > Arka plan.
  try {
    await saveCurrentTheme()
  } catch (err) {
    console.error('Failed to persist initial theme during setup', err)
  }
}

function finish() {
  if (data.loading) { return }
  if (data.step === 3 && hasError) { return }
  data.loading = true
  bootstrap.bootstrap(data.path).then(async () => {
    emit('ready', data)
    if (state.value) {
      state.value.localeSet(locale.value)
    } else {
      const dismiss = watch(state, (s) => {
        if (s) {
          s.localeSet(locale.value)
          dismiss()
        }
      })
    }
    void persistInitialTheme()
  }).catch((err) => {
    data.loading = false
    throw err
  })
}

// Kept as `setup` for the template's original call sites.
const setup = finish
</script>

<style scoped>
.setup-main {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  justify-content: center;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 8px 16px 24px;
}

.setup-column {
  width: 100%;
  max-width: 760px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.setup-topbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}

.setup-topbar__logo {
  width: 20px;
  height: 20px;
  image-rendering: pixelated;
}

.setup-topbar__name {
  font-size: 0.875rem;
  font-weight: 600;
}

.setup-topbar__version {
  font-size: 0.75rem;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
}

/* Step indicator: square slots (hotbar language), thin line connectors */
.setup-steps {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 12px 0 4px;
  flex-wrap: wrap;
}

.setup-steps__line {
  width: 16px;
  height: 1px;
  margin-top: 17px;
  background: rgba(var(--v-theme-on-surface), 0.25);
}

.setup-step-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 76px;
}

.setup-step-cell__label {
  font-size: 0.7rem;
  line-height: 1.2;
  text-align: center;
  opacity: 0.75;
}

.setup-step {
  position: relative;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid rgba(var(--v-theme-on-surface), 0.25);
  border-radius: 0;
  background: rgba(var(--v-theme-on-surface), 0.06);
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.875rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: default;
  padding: 0;
}

.setup-step--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-primary));
}

.setup-step--done {
  cursor: pointer;
  border-color: rgba(var(--v-theme-primary), 0.6);
}

.setup-step--done:hover {
  background: rgba(var(--v-theme-primary), 0.16);
}

.setup-step:disabled {
  opacity: 0.85;
}

.setup-step:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.setup-step__num {
  line-height: 1;
}

.setup-step__check {
  display: none;
  line-height: 1;
}

.setup-step--done .setup-step__check {
  display: flex;
}

.setup-step--done .setup-step__num {
  display: none;
}

.setup-steps__count {
  display: none;
  font-size: 0.8rem;
  opacity: 0.75;
  padding-bottom: 4px;
}

.setup-title {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 8px 0 2px;
}

.setup-subtitle {
  font-size: 0.875rem;
  opacity: 0.75;
  margin: 0 0 12px;
}

.setup-body {
  flex: 1 1 auto;
  min-height: 0;
}

.setup-window {
  height: 100%;
}

.setup-window-item {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
}

/* Step transitions: at most 150ms */
.setup-fade-enter-active,
.setup-fade-leave-active {
  transition: opacity 150ms ease;
}

.setup-fade-enter-from,
.setup-fade-leave-to {
  opacity: 0;
}

/* Narrow windows: hide the step labels, show "Step N / 4" instead */
@media (max-width: 640px) {
  .setup-step-cell__label {
    display: none;
  }

  .setup-steps__count {
    display: block;
  }
}

@media (prefers-reduced-motion: reduce) {
  .setup-fade-enter-active,
  .setup-fade-leave-active {
    transition: none;
  }
}
</style>