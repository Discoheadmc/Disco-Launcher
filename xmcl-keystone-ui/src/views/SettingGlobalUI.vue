<template>
  <div>
    <SettingCard class="mb-4" :title="t('setting.uiLayout.name')" icon="dashboard">
      <!-- Disco (task 4): the "Sidebar Style" (Classic/Notch) selector was
           removed - the sidebar always renders in the Classic style. Position
           and pinned-instance settings remain. -->

      <!-- Düzen group: always visible while Beta Mode is on. Never hidden by
           the layout switches themselves, so nobody can lock themselves out
           of the toggles that brought them here. -->
      <div v-if="betaMode" class="setting-group" data-testid="setting-group-layout">
        <div class="setting-group__header">
          <v-icon size="16">dashboard</v-icon>
          <span>{{ t('setting.uiLayout.name') }}</span>
        </div>
        <div class="setting-group__body">
          <!-- Disco: UI identity toggles. Independent switches - all four
               combinations must work, and "off + off" is the classic layout
               exactly as it was before this feature existed. Disco Launcher:
               the layout readers check the effective value, so flipping the
               gate off restores the classic layout without touching these
               toggles. -->
          <SettingItem :description="t('setting.uiLayout.inventoryThemeHint')">
            <template #title>
              {{ t('setting.uiLayout.inventoryTheme') }}
              <BetaBadge />
            </template>
            <template #action>
              <v-switch v-model="inventoryTheme" color="primary" hide-details dense />
            </template>
          </SettingItem>
          <SettingItem :description="t('setting.uiLayout.dashboardHomeHint')">
            <template #title>
              {{ t('setting.uiLayout.dashboardHome') }}
              <BetaBadge />
            </template>
            <template #action>
              <v-switch v-model="dashboardHome" color="primary" hide-details dense />
            </template>
          </SettingItem>
          <SettingItem :title="t('setting.uiLayout.backToClassic')">
            <template #action>
              <v-btn variant="outlined" @click="backToClassic">
                {{ t('setting.uiLayout.backToClassic') }}
              </v-btn>
            </template>
          </SettingItem>
        </div>
      </div>

      <!-- Kenar Çubuğu group: hidden while the Envanter Teması is active
           (Beta Mode on AND the theme on) - that layout has no sidebar. The
           stored position choice is never cleared, it simply hides. -->
      <div v-if="!inventoryThemeActive" class="setting-group" data-testid="setting-group-sidebar">
        <div class="setting-group__header">
          <v-icon size="16">view_sidebar</v-icon>
          <span>{{ t('setting.sidebarPosition') }}</span>
        </div>
        <div class="setting-group__body">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div class="md:col-span-5 flex justify-center items-center">
              <!-- Live Preview: built from theme tokens so it stays readable
                   in both themes (the old fixed #f5f5f5 box plus a Vuetify 2
                   grey--text caption was unreadable on a dark surface). -->
              <div class="sidebar-preview-container elevation-1 rounded-lg">
                <div class="sidebar-preview-wrapper">
                  <div
                    :class="[
                      'sidebar-preview',
                      `position-${sidebarPosition}`,
                    ]"
                  >
                    <div class="sidebar-preview-main">
                      <div class="sidebar-preview-classic">
                        <div class="preview-sidebar-item"></div>
                        <div class="preview-sidebar-item"></div>
                        <div class="preview-sidebar-item"></div>
                      </div>
                    </div>
                    <div class="sidebar-preview-content">
                      <div class="sidebar-preview-content-header"></div>
                      <div class="sidebar-preview-content-body"></div>
                    </div>
                  </div>
                </div>
                <div class="text-caption text-center mt-2 sidebar-preview__caption">
                  {{ t('setting.livePreview') }}
                </div>
              </div>
            </div>
            <div class="md:col-span-7">
              <!-- Position -->
              <SettingItem :title="t('setting.sidebarPosition')">
                <template #action>
                  <v-btn-toggle
                    v-roving-tabindex
                    v-model="sidebarPositionIndex"
                    mandatory
                    density="compact"
                    color="primary"
                    :aria-label="t('setting.sidebarPosition')"
                  >
                    <v-btn size="small">
                      <v-icon size="small">arrow_back</v-icon>
                    </v-btn>
                    <v-btn size="small">
                      <v-icon size="small">arrow_forward</v-icon>
                    </v-btn>
                  </v-btn-toggle>
                </template>
              </SettingItem>

              <v-divider class="my-2" />
              <!-- Show Only Pinned Instances. Only the classic sidebar reads
                   it (AppSideBarInstances / Notch / the instance menu), so
                   it lives with the sidebar settings and hides with them. -->
              <SettingItem
                :title="t('setting.sidebarShowOnlyPinned')"
                :description="t('setting.sidebarShowOnlyPinnedHint')"
              >
                <template #action>
                  <v-switch v-model="sidebarShowOnlyPinned" color="primary" hide-details dense />
                </template>
              </SettingItem>
            </div>
          </div>
        </div>
      </div>
    </SettingCard>
    <SettingCard class="mb-4" :title="t('setting.themeSettings')" icon="style">
      <AppearanceItems :theme="currentTheme" @save="onSave" />

      <!-- Theme Store Management (always shown) -->
      <v-divider class="my-4" />
      <SettingItem
        :title="t('setting.themeStore.name')"
        :description="t('setting.themeStore.description')"
      >
        <template #action>
          <v-btn variant="outlined" @click="showSaveDialog = true">
            <v-icon start size="small">save</v-icon>
            {{ t('setting.themeStore.saveToStore') }}
          </v-btn>
        </template>
      </SettingItem>

      <!-- Stored Themes List -->
      <div v-if="storedThemes.length > 0" class="px-4 pb-2">
        <div class="text-caption grey--text mb-2">{{ t('setting.themeStore.savedThemes') }}</div>
        <div class="flex flex-wrap gap-2">
          <v-chip
            v-for="theme in storedThemes"
            :key="theme.name"
            closable
            density="compact"
            variant="outlined"
            @click="onLoadTheme(theme.name)"
            @click:close="onDeleteTheme(theme.name)"
          >
            <template #prepend>
              <v-icon size="small">palette</v-icon>
            </template>
            {{ theme.name }}
          </v-chip>
        </div>
      </div>
      <div v-else class="px-4 pb-2 text-caption grey--text">
        {{ t('setting.themeStore.noSavedThemes') }}
      </div>

      <!-- Save Theme Dialog -->
      <v-dialog v-model="showSaveDialog" max-width="400">
        <v-card :title="t('setting.themeStore.saveDialogTitle')">
          <v-card-text>
            <v-text-field
              v-model="newThemeName"
              :label="t('setting.themeStore.themeName')"
              :hint="t('setting.themeStore.themeNameHint')"
              persistent-hint
              autofocus
              @keydown.enter="onSaveToStore"
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn @click="showSaveDialog = false" variant="text">{{ t('shared.cancel') }}</v-btn>
            <v-btn
              color="primary"
              :disabled="!newThemeName.trim()"
              @click="onSaveToStore"
              variant="text"
            >
              {{ t('modified.save') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <!-- Load Theme Confirmation Dialog -->
      <v-dialog v-model="showLoadConfirmDialog" max-width="400">
        <v-card
          :title="t('setting.themeStore.loadConfirmTitle')"
          :text="t('setting.themeStore.loadConfirmMessage')"
        >
          <v-card-actions>
            <v-spacer />
            <v-btn @click="showLoadConfirmDialog = false" variant="text">{{
              t('shared.cancel')
            }}</v-btn>
            <v-btn color="warning" @click="confirmLoadTheme" variant="text">
              {{ t('setting.themeStore.loadTheme') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <template v-if="env && env.os === 'linux'">
        <v-divider class="my-4" />
        <SettingItemCheckbox
          v-model="linuxTitlebar"
          :title="t('setting.linuxTitlebar')"
          :description="t('setting.linuxTitlebarDescription')"
        />
      </template>
    </SettingCard>

  </div>
</template>

<script setup lang="ts">
import SettingCard from '@/components/SettingCard.vue'
import AppearanceItems from '@/components/AppearanceItems.vue'
import { vRovingTabindex } from '@/directives/rovingTabindex'
import SettingItem from '@/components/SettingItem.vue'
import SettingItemCheckbox from '@/components/SettingItemCheckbox.vue'
import BetaBadge from '@/components/BetaBadge.vue'
import { useLocalStorage } from '@vueuse/core'
import { kEnvironment } from '@/composables/environment'
import { kSettingsState } from '@/composables/setting'
import { useInjectSidebarSettings } from '@/composables/sidebarSettings'
import { kTheme } from '@/composables/theme'
import { injection } from '@/util/inject'
import { Ref, computed, watch, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const env = injection(kEnvironment)
const {
  currentTheme,
  saveCurrentTheme,
  storedThemes,
  saveToStore,
  loadFromStore,
  deleteFromStore,
  refreshStoredThemes,
} = injection(kTheme)
const { state } = injection(kSettingsState)

const linuxTitlebar = computed({
  get: () => state.value?.linuxTitlebar ?? false,
  set: (v) => state.value?.linuxTitlebarSet(v),
})

// Disco: UI identity. Read straight off the shared settings state so the
// switch reacts the moment the settings file is patched, and writes go
// through the Settings setters (same path the other toggles use).
const inventoryTheme = computed({
  get: () => state.value?.inventoryTheme ?? true,
  set: (v) => state.value?.inventoryThemeSet(v),
})
const dashboardHome = computed({
  get: () => state.value?.dashboardHome ?? true,
  set: (v) => state.value?.dashboardHomeSet(v),
})
// Disco Launcher: Beta Mode gate. The two toggles above only exist while the
// gate is on; their readers elsewhere check the effective value, so turning it
// off restores the classic layout right away.
const betaMode = computed({
  get: () => state.value?.betaMode ?? false,
  set: (v) => state.value?.betaModeSet(v),
})
/**
 * The Envanter Teması is really on only when Beta Mode is on and the theme
 * switch is on — the same effective value the layout readers use. While it is
 * on the sidebar (and its settings) do not exist, so the "Kenar Çubuğu"
 * group hides without touching the stored position choice.
 */
const inventoryThemeActive = computed(() => betaMode.value && inventoryTheme.value)
function backToClassic() {
  inventoryTheme.value = false
  dashboardHome.value = false
}

function onSave() {
  saveCurrentTheme()
}

// --- Theme Store Management ---
const showSaveDialog = ref(false)
const showLoadConfirmDialog = ref(false)
const newThemeName = ref('')
const pendingLoadThemeName = ref('')

async function onSaveToStore() {
  const name = newThemeName.value.trim()
  if (!name) return
  newThemeName.value = ''
  showSaveDialog.value = false
  await saveToStore(name)
}

function onLoadTheme(name: string) {
  pendingLoadThemeName.value = name
  showLoadConfirmDialog.value = true
}

async function confirmLoadTheme() {
  await loadFromStore(pendingLoadThemeName.value)
  showLoadConfirmDialog.value = false
  pendingLoadThemeName.value = ''
}

async function onDeleteTheme(name: string) {
  await deleteFromStore(name)
}

// --- UI Customization State ---
// Disco (task 4): the sidebar style is fixed to Classic — the style, notch
// align, auto-hide and scale settings were removed. The `sidebarSettings`
// store still carries them (harmless, ignored by the layout) so the notch
// implementation remains intact for a possible future re-introduction.
const sidebarSettings = useInjectSidebarSettings()
const sidebarPosition = sidebarSettings.position
const sidebarShowOnlyPinned = sidebarSettings.showOnlyPinned
const myStuffStyle = useLocalStorage('myStuffStyle', 'new', { writeDefaults: false }) as Ref<'old' | 'new'>

// --- Computed Properties for UI Controls ---

// Sidebar Position Selector
const sidebarPositionIndex = computed({
  get: () => {
    const positions = ['left', 'right', 'top', 'bottom']
    return positions.indexOf(sidebarPosition.value)
  },
  set: (v: number) => {
    const positions: Array<'left' | 'right' | 'top' | 'bottom'> = ['left', 'right', 'top', 'bottom']
    sidebarPosition.value = positions[v] || 'left'
  },
})

// My Stuff Style Selector
const myStuffStyles = ['old', 'new'] as const
const myStuffStyleIndex = computed({
  get: () => myStuffStyles.indexOf(myStuffStyle.value as any),
  set: (v) => {
    myStuffStyle.value = myStuffStyles[v] as 'old' | 'new'
  },
})


</script>

<style scoped>
.v-card {
}

.transparent-bg {
  background-color: transparent !important;
}

.style-option-card {
  cursor: pointer;
  transition: all 0.2s ease-in-out;
  position: relative;
}

.style-option-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12);
}

.style-option-card.selected {
  border-color: var(--v-primary-base);
  background-color: rgba(var(--v-primary-base), 0.04);
}

.check-icon {
  position: absolute;
  top: 12px;
  right: 12px;
}

.style-preview-container {
  width: 100%;
  height: 140px;
  border-radius: 8px;
  background-color: #f5f5f5;
  overflow: hidden;
  padding: 8px;
}

/* Preview Styles */
.style-preview-old,
.style-preview-new {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-header {
  height: 16px;
  background-color: #e0e0e0;
  border-radius: 4px;
}

.preview-sidebar {
  width: 25%;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 4px;
}

.preview-sidebar-item {
  height: 8px;
  background-color: rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 2px;
}

.preview-content {
  flex-grow: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-content-row {
  height: 12px;
  background-color: rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 2px;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  flex-grow: 1;
}

.preview-grid-item {
  background-color: rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 4px;
}

/* Sidebar Preview */
/* Grouped sections: matches the pattern the General settings use. */
.setting-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.setting-group__header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 16px 2px;
  color: rgba(var(--v-theme-on-surface), 0.62);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  user-select: none;
}

.setting-group__body {
  border-radius: var(--card-subsection-radius, 3px);
  background: rgba(var(--v-theme-on-surface), 0.03);
  padding: 4px 0;
}

.sidebar-preview-container {
  width: 100%;
  height: 200px;
  /* Theme tokens: the old fixed light-gray box was unreadable in dark mode.
     --color-bg is the live page background (it follows the user's surface
     color), so fall back to the raw theme background when it is unset. */
  background-color: var(--color-bg, rgb(var(--v-theme-background)));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 16px;
}

.sidebar-preview__caption {
  color: rgba(var(--v-theme-on-surface), 0.6) !important;
}

.sidebar-preview-wrapper {
  width: 160px;
  height: 100px;
  position: relative;
}

.sidebar-preview {
  width: 100%;
  height: 100%;
  transform-origin: center;
}

.sidebar-preview-main {
  width: 100%;
  height: 100%;
  background-color: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.18);
  border-radius: 4px;
  display: flex;
  overflow: hidden;
}

/* Position modifiers */
.sidebar-preview.position-left .sidebar-preview-main {
  flex-direction: row;
}
.sidebar-preview.position-right .sidebar-preview-main {
  flex-direction: row-reverse;
}
.sidebar-preview.position-top .sidebar-preview-main {
  flex-direction: column;
}
.sidebar-preview.position-bottom .sidebar-preview-main {
  flex-direction: column-reverse;
}

/* Classic Sidebar */
.sidebar-preview-classic {
  width: 24px;
  background-color: #eeeeee;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 0;
  gap: 4px;
}

/* Notch Sidebar */
.sidebar-preview-notch {
  display: flex;
  padding: 4px;
  gap: 4px;
  background-color: transparent; /* Ensure visibility against main bg */
}

/* Horizontal alignment for Top/Bottom */
.sidebar-preview.position-top .sidebar-preview-notch,
.sidebar-preview.position-bottom .sidebar-preview-notch {
  width: 100%;
  flex-direction: row;
  height: 24px;
  align-items: center;
}

/* Vertical alignment for Left/Right */
.sidebar-preview.position-left .sidebar-preview-notch,
.sidebar-preview.position-right .sidebar-preview-notch {
  height: 100%;
  flex-direction: column;
  width: 24px;
  justify-content: center; /* Default vertical align */
}

.sidebar-preview-notch-item {
  width: 12px;
  height: 12px;
  background-color: #bdbdbd;
  border-radius: 3px;
  flex-shrink: 0;
}

/* Notch Alignment - Horizontal (Top/Bottom) */
.sidebar-preview.position-top.align-start .sidebar-preview-notch,
.sidebar-preview.position-bottom.align-start .sidebar-preview-notch {
  justify-content: flex-start;
}
.sidebar-preview.position-top.align-center .sidebar-preview-notch,
.sidebar-preview.position-bottom.align-center .sidebar-preview-notch {
  justify-content: center;
}
.sidebar-preview.position-top.align-end .sidebar-preview-notch,
.sidebar-preview.position-bottom.align-end .sidebar-preview-notch {
  justify-content: flex-end;
}

/* Notch Alignment - Vertical (Left/Right) */
.sidebar-preview.position-left.align-start .sidebar-preview-notch,
.sidebar-preview.position-right.align-start .sidebar-preview-notch {
  justify-content: flex-start;
}
.sidebar-preview.position-left.align-center .sidebar-preview-notch,
.sidebar-preview.position-right.align-center .sidebar-preview-notch {
  justify-content: center;
}
.sidebar-preview.position-left.align-end .sidebar-preview-notch,
.sidebar-preview.position-right.align-end .sidebar-preview-notch {
  justify-content: flex-end;
}

.sidebar-preview-content {
  flex-grow: 1;
  background-color: #fafafa;
  padding: 8px;
}

.sidebar-preview-content-header {
  height: 8px;
  width: 50%;
  background-color: rgba(var(--v-theme-on-surface), 0.22);
  border-radius: 2px;
  margin-bottom: 4px;
}

.sidebar-preview-content-body {
  height: 60%;
  background-color: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 2px;
}
</style>
