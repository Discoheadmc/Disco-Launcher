<template>
    <SettingItemSelect
      v-model="darkModel"
      :title="t('setting.darkTheme')"
      :description="t('setting.darkThemeDescription')"
      :items="themes"
    />
    <!-- Disco (task 5, restored): free-form per-surface color customization
         is back. Blur sliders stay removed (minimal theme decision from G5).
         All colors are stored in the theme object, so they flow through the
         existing export/import/persist theme pipeline untouched. -->
    <div class="color-theme-row">
      <div class="color-theme-row__reset">
        <v-tooltip color="warning" location="end">
          <template #activator="{ props: tooltipProps }">
            <v-btn icon variant="text" v-bind="tooltipProps" @click="resetToDefault">
              <v-icon> restore </v-icon>
            </v-btn>
          </template>
          {{ t('setting.resetToDefault') }}
        </v-tooltip>
      </div>

      <div class="color-theme-row__text">
        <div class="color-theme-row__title">
          {{ t('setting.colorTheme.name') }}
        </div>
        <div class="color-theme-row__subtitle">
          {{ t('setting.colorTheme.description') }}
        </div>
      </div>

      <div class="color-theme-row__colors">
        <SettingAppearanceColor
          v-model="appBarColor"
          :text="t('setting.colorTheme.appBarColor')"
        />
        <SettingAppearanceColor
          v-model="sideBarColor"
          :text="t('setting.colorTheme.sideBarColor')"
        />
        <SettingAppearanceColor
          v-model="primaryColor"
          :text="t('setting.colorTheme.primaryColor')"
        />
        <SettingAppearanceColor
          v-model="cardColor"
          :text="t('setting.colorTheme.cardColor')"
        />
        <SettingAppearanceColor
          v-model="backgroundColor"
          :text="t('setting.colorTheme.backgroundColor')"
        />
        <SettingAppearanceColor
          v-model="warningColor"
          :text="t('setting.colorTheme.warningColor')"
        />
        <SettingAppearanceColor v-model="errorColor" :text="t('setting.colorTheme.errorColor')" />
        <!-- Disco: dedicated color for the instance "launch" button, independent
             from the accent/primary color. Empty = built-in green style. -->
        <SettingAppearanceColor
          v-model="launchButtonColor"
          :text="t('setting.colorTheme.launchButtonColor')"
        />
      </div>
    </div>
    <!-- Disco: gray surface colors (background/card/input/border) editor.
         Kept separate from the Tema Renkleri row above on purpose. -->
    <SettingItem
      :title="t('setting.surfaceColors.name')"
      :description="t('setting.surfaceColors.description')"
      long-action
    >
      <template #action>
        <v-btn
          variant="outlined"
          data-testid="surface-colors-open"
          @click="showSurfaceColors = true"
        >
          {{ t('setting.surfaceColors.open') }}
        </v-btn>
      </template>
    </SettingItem>
    <SurfaceColorsMenu
      v-model="showSurfaceColors"
      :theme="props.theme"
      @save="emit('save')"
    />
    <SettingItemSelect
      v-model="backgroundType"
      :title="t('setting.backgroundType')"
      :description="t('setting.backgroundTypeDescription')"
      :items="backgroundTypes"
    />
    <v-divider v-if="!props.dense" class="my-3" />
    <template v-if="!props.instancePath">
      <SettingItem
        :title="t('setting.backgroundPages')"
        :description="t('setting.backgroundPagesDescription')"
        long-action
      >
        <template #action>
          <div class="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
            <v-checkbox
              v-model="backgroundHomePage"
              hide-details
              density="compact"
              color="primary"
              data-testid="background-page-home"
              :aria-label="t('setting.backgroundPageHome')"
            >
              <template #label>
                <span class="text-caption">{{ t('setting.backgroundPageHome') }}</span>
              </template>
            </v-checkbox>
            <v-checkbox
              v-model="backgroundInstancePages"
              hide-details
              density="compact"
              color="primary"
              data-testid="background-page-instance"
              :aria-label="t('setting.backgroundPageInstance')"
            >
              <template #label>
                <span class="text-caption">{{ t('setting.backgroundPageInstance') }}</span>
              </template>
            </v-checkbox>
            <v-checkbox
              v-model="backgroundStorePage"
              hide-details
              density="compact"
              color="primary"
              data-testid="background-page-store"
              :aria-label="t('setting.backgroundPageStore')"
            >
              <template #label>
                <span class="text-caption">{{ t('setting.backgroundPageStore') }}</span>
              </template>
            </v-checkbox>
            <v-checkbox
              v-model="backgroundSettingsPage"
              hide-details
              density="compact"
              color="primary"
              data-testid="background-page-settings"
              :aria-label="t('setting.backgroundPageSettings')"
            >
              <template #label>
                <span class="text-caption">{{ t('setting.backgroundPageSettings') }}</span>
              </template>
            </v-checkbox>
            <v-checkbox
              v-model="backgroundAccountPage"
              hide-details
              density="compact"
              color="primary"
              data-testid="background-page-account"
              :aria-label="t('setting.backgroundPageAccount')"
            >
              <template #label>
                <span class="text-caption">{{ t('setting.backgroundPageAccount') }}</span>
              </template>
            </v-checkbox>
          </div>
        </template>
      </SettingItem>
      <SettingItem
        :title="t('setting.backgroundDimmer')"
        :description="t('setting.backgroundDimmerDescription')"
        long-action
      >
        <template #action>
          <v-slider
            v-model="backgroundDimmer"
            class="appearance-slider"
            :min="0"
            :max="100"
            :step="1"
            density="compact"
            color="primary"
            hide-details
            data-testid="background-dimmer"
          >
            <template #append>
              <span class="appearance-slider__value" data-testid="background-dimmer-value">
                {{ backgroundDimmer }}%
              </span>
            </template>
          </v-slider>
        </template>
      </SettingItem>
      <v-divider v-if="!props.dense" class="my-3" />
    </template>
    <!-- Disco: the overlay only makes sense on top of media. -->
    <SettingItemCheckbox
      v-if="backgroundType === 'image' || backgroundType === 'video'"
      v-model="backgroundColorOverlay"
      :title="t('setting.backgroundColorAbove')"
      :description="t('setting.backgroundColorAboveDescription')"
    />
    <SettingItem
      v-if="backgroundType === 'image'"
      :title="t('setting.backgroundImage')"
      :description="t('setting.backgroundImageDescription')"
      long-action
    >
      <template #action>
        <v-btn
          v-shared-tooltip="() => t('setting.useDesktopBackground')"
          icon
          variant="text"
          class="mr-2"
          :loading="settingDesktopBackground"
          @click="applyDesktopBackground"
        >
          <v-icon>wallpaper</v-icon>
        </v-btn>
        <v-select
          v-model="backgroundImageFit"
          class="mr-4 w-40"
          variant="outlined"
          density="compact"
          hide-details
          item-title="text"
          item-value="value"
          :label="t('setting.backgroundImageFit.name')"
          :items="backgroundImageFits"
        />
        <v-btn variant="outlined" class="mr-2" :disabled="!backgroundImage" @click="clearImage">
          {{ t('setting.backgroundImageClear') }}
        </v-btn>
        <v-menu open-on-hover close-delay="100">
          <template #activator="{ props: activatorProps }">
            <v-btn variant="outlined" v-bind="activatorProps" @click="selectImage">
              {{ t('setting.select') }}
            </v-btn>
          </template>
          <v-list density="compact">
            <v-list-item @click="showImageUrlDialog = true">
              <template #prepend>
                <v-icon>link</v-icon>
              </template>
              <v-list-item-title>{{ t('setting.enterUrl') }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>
      </template>
    </SettingItem>
    <!-- Disco: background video. The picked file is copied into the launcher's
         own data folder by the theme service, so the choice survives moving
         the original file. Muted + looping; it pauses whenever the launcher is
         not visible (see AppBackground). -->
    <template v-if="backgroundType === BackgroundType.VIDEO">
      <v-alert
        v-if="backgroundVideoError"
        type="warning"
        variant="tonal"
        density="compact"
        class="mx-4 mb-2"
        data-testid="background-video-error"
      >
        {{ t('setting.backgroundVideoFailed') }}
      </v-alert>
      <SettingItem
        :title="t('setting.backgroundVideo')"
        :description="t('setting.backgroundVideoDescription')"
        long-action
      >
        <template #action>
          <v-select
            v-model="backgroundImageFit"
            class="mr-4 w-40"
            variant="outlined"
            density="compact"
            hide-details
            item-title="text"
            item-value="value"
            :label="t('setting.backgroundImageFit.name')"
            :items="backgroundImageFits"
          />
          <v-btn variant="outlined" class="mr-2" :disabled="!backgroundImage" @click="clearVideo">
            {{ t('setting.backgroundImageClear') }}
          </v-btn>
          <v-btn variant="outlined" @click="selectVideo">
            {{ t('setting.select') }}
          </v-btn>
        </template>
      </SettingItem>
      <!-- Disco: video sound. Defaults to muted (backgroundVolume 0); the value
           is applied live by AppBackground and persisted with the theme. -->
      <SettingItem
        :title="t('setting.backgroundVideoVolume')"
        :description="t('setting.backgroundVideoVolumeDescription')"
        long-action
      >
        <template #action>
          <v-btn
            icon
            variant="outlined"
            class="appearance-audio-mute mr-3"
            :aria-label="volumePercent > 0 ? t('setting.backgroundVideoMute') : t('setting.backgroundVideoUnmute')"
            data-testid="background-video-mute"
            @click="toggleVideoMute"
          >
            <v-icon>{{ volumePercent > 0 ? 'volume_up' : 'volume_off' }}</v-icon>
          </v-btn>
          <v-slider
            v-model="volumePercent"
            class="appearance-slider"
            :min="0"
            :max="100"
            :step="1"
            density="compact"
            color="primary"
            hide-details
            data-testid="background-video-volume"
          >
            <template #append>
              <span class="appearance-slider__value" data-testid="background-video-volume-value">
                {{ volumePercent }}
              </span>
            </template>
          </v-slider>
        </template>
      </SettingItem>
    </template>
    <!-- Disco (task 5): background music was removed together with the
         particle/halo/video backgrounds. -->
    <v-divider v-if="!props.dense && (backgroundType === 'image' || backgroundType === BackgroundType.VIDEO)" class="my-3" />
    <!-- Disco (task 5): the font size controls were removed — typography is
         fixed in the minimal theme. Font family selection remains. -->
    <v-divider v-if="!props.dense" class="my-3" />
    <SettingItem
      :title="t('setting.themeFont')"
      :description="t('setting.themeFontDescription')"
      long-action
    >
      <template #action>
        <v-menu open-on-hover close-delay="100">
          <template #activator="{ props: activatorProps }">
            <v-btn variant="outlined" class="mr-2" v-bind="activatorProps" @click="onSelectFont">
              {{ t('setting.themeSelectFont') }}
            </v-btn>
          </template>
          <v-list density="compact">
            <v-list-item @click="showFontUrlDialog = true">
              <template #prepend>
                <v-icon>link</v-icon>
              </template>
              <v-list-item-title>{{ t('setting.enterUrl') }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>
        <v-btn variant="outlined" @click="onRevertFont">
          {{ t('setting.themeResetFont') }}
        </v-btn>
      </template>
    </SettingItem>
    <v-divider v-if="!props.dense" class="my-3" />
    <SettingItem
      :title="t('setting.customCss.title')"
      :description="t('setting.customCss.advancedDescription')"
    >
      <template #action>
        <v-switch
          :model-value="cssEnabled"
          color="primary"
          hide-details
          density="compact"
          :aria-label="t('setting.customCss.title')"
          data-testid="custom-css-global-toggle"
          @update:model-value="onToggleCss"
        />
      </template>
    </SettingItem>
    <CustomCssEditor
      v-if="cssEnabled"
      :css="cssContent"
      @update:css="saveCss"
    />
    <v-divider v-if="!props.dense" class="my-3" />
    <SettingItem :title="t('setting.themeShare')" :description="t('setting.themeShareDescription')">
      <template #action>
        <v-btn variant="outlined" class="mr-2" @click="onExportTheme">
          {{ t('setting.themeExport') }}
        </v-btn>
        <v-btn variant="outlined" @click="onImportTheme">
          {{ t('setting.themeImport') }}
        </v-btn>
      </template>
    </SettingItem>

    <!-- Image URL Dialog -->
    <v-dialog v-model="showImageUrlDialog" max-width="500">
      <v-card :title="t('setting.backgroundImageUrl')">
        <v-card-text>
          <v-text-field
            v-model="imageUrlInput"
            autofocus
            variant="filled"
            :label="t('setting.backgroundImageUrlPlaceholder')"
            @keydown.enter="applyImageUrl"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="showImageUrlDialog = false" variant="outlined">
            {{ t('shared.cancel') }}
          </v-btn>
          <v-btn
            color="primary"
            :disabled="!imageUrlInput"
            @click="applyImageUrl"
            variant="outlined"
          >
            {{ t('shared.ok') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Disco (task 5): the video/music URL dialogs were removed with the
         video background and background music settings. -->

    <!-- Font URL Dialog -->
    <v-dialog v-model="showFontUrlDialog" max-width="500">
      <v-card :title="t('setting.themeFontUrl')">
        <v-card-text>
          <v-text-field
            v-model="fontUrlInput"
            autofocus
            variant="filled"
            :label="t('setting.themeFontUrlPlaceholder')"
            @keydown.enter="applyFontUrl"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="showFontUrlDialog = false" variant="outlined">
            {{ t('shared.cancel') }}
          </v-btn>
          <v-btn color="primary" :disabled="!fontUrlInput" @click="applyFontUrl" variant="outlined">
            {{ t('shared.ok') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Video cleanup: leaving the video type offers to delete the copy that
         the theme service keeps in the launcher's own data folder. -->
    <v-dialog v-model="videoCleanupShown" max-width="420" :persistent="true">
      <v-card data-testid="background-video-cleanup">
        <v-card-title class="text-body-1">{{ t('setting.backgroundVideoCleanupTitle') }}</v-card-title>
        <v-card-text>{{ t('setting.backgroundVideoCleanup') }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="skipVideoCleanup">{{ t('setting.backgroundVideoKeep') }}</v-btn>
          <v-btn color="primary" data-testid="background-video-cleanup-yes" @click="doVideoCleanup">
            {{ t('setting.backgroundVideoCleanupAction') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
</template>
<script lang="ts" setup>
import CustomCssEditor from '@/components/CustomCssEditor.vue'
import SettingItem from '@/components/SettingItem.vue'
import SettingItemCheckbox from '@/components/SettingItemCheckbox.vue'
import SettingAppearanceColor from '@/components/SettingAppearanceColor.vue'
import SettingItemSelect from '@/components/SettingItemSelect.vue'
import SurfaceColorsMenu from '@/components/SurfaceColorsMenu.vue'
import { kCustomCss } from '@/composables/customCss'
import { kEnvironment } from '@/composables/environment'
import { kInstanceTheme } from '@/composables/instanceTheme'
import { kSettingsState } from '@/composables/setting'
import { BackgroundType, UIThemeDataV1, useThemeWritter } from '@/composables/theme'
import { backgroundVideoError } from '@/composables/backgroundVideo'
import { useSettings } from '@/composables/setting'
import { injection } from '@/util/inject'
import { vSharedTooltip } from '@/directives/sharedTooltip'
import { useNotifier } from '@/composables/notifier'

const props = defineProps<{
  theme: UIThemeDataV1
  /**
   * If provided, media files will be stored under the instance's theme folder.
   * This keeps instance theme media separate from global theme media.
   */
  instancePath?: string

  dense?: boolean
}>()
const { showOpenDialog, showSaveDialog } = windowController
const { t } = useI18n()
const { notify } = useNotifier()
const env = injection(kEnvironment)

// Default folder to open in the font picker: the OS system font directory.
const defaultFontFolder = computed(() => {
  switch (env.value?.os) {
    case 'windows':
      return 'C:\\Windows\\Fonts'
    case 'osx':
      return '/System/Library/Fonts'
    case 'linux':
      return '/usr/share/fonts'
    default:
      return undefined
  }
})

const emit = defineEmits<{
  (e: 'save'): void
}>()
const {
  backgroundImage,
  setBackgroundImage,
  setBackgroundImageUrl,
  setBackgroundToDesktop,
  clearBackgroundImage,
  exportTheme,
  importTheme,
  resetToDefault,
  setFont,
  setFontUrl,
  resetFont,
  backgroundColorOverlay,
  backgroundType,
  backgroundImageFit,
  volume,
  appBarColor,
  sideBarColor,
  primaryColor,
  cardColor,
  backgroundColor,
  warningColor,
  errorColor,
  launchButtonColor,
  dark,
} = useThemeWritter(
  computed(() => props.theme),
  () => emit('save'),
  { instancePath: props.instancePath },
)

const {
  backgroundHomePage,
  backgroundInstancePages,
  backgroundStorePage,
  backgroundSettingsPage,
  backgroundAccountPage,
  backgroundDimmer,
} = useSettings()

// When switching to an image background with nothing set before, default to
// the current OS desktop wallpaper. The dimmer (not the color overlay) is
// what darkens the media on the selected pages.
watch(backgroundType, (type) => {
  if (type !== BackgroundType.IMAGE) return
  if (!backgroundImage.value) {
    applyDesktopBackground()
  }
})

// ── Custom CSS ─────────────────────────────────────────────────
// Scoped to the instance when `instancePath` is set, otherwise the global theme.
const globalCustomCss = injection(kCustomCss)
const instanceThemeCtx = injection(kInstanceTheme)
const { state: settingsState } = injection(kSettingsState)

const isInstance = computed(() => !!props.instancePath)
const cssEnabled = computed(() => props.theme.customCssEnabled ?? false)
const cssContent = computed(() => (isInstance.value ? instanceThemeCtx.customCss.value : globalCustomCss.css.value))
function saveCss(value: string) {
  if (isInstance.value) {
    instanceThemeCtx.setCustomCss(value)
  } else {
    globalCustomCss.save(value)
  }
}
function onToggleCss(value: boolean | null) {
  props.theme.customCssEnabled = value ?? false
  emit('save')
}

// URL input refs
const imageUrlInput = ref('')
const fontUrlInput = ref('')

// Disco: surface colors (Yüzey Renkleri) editor dialog.
const showSurfaceColors = ref(false)

// Dialog show states
const showImageUrlDialog = ref(false)
const showFontUrlDialog = ref(false)

// URL apply functions
function isValidHttpUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://')
}

async function applyImageUrl() {
  if (imageUrlInput.value && isValidHttpUrl(imageUrlInput.value)) {
    await setBackgroundImageUrl(imageUrlInput.value, 'image')
    imageUrlInput.value = ''
    showImageUrlDialog.value = false
  }
}

async function applyFontUrl() {
  if (fontUrlInput.value && isValidHttpUrl(fontUrlInput.value)) {
    await setFontUrl(fontUrlInput.value)
    fontUrlInput.value = ''
    showFontUrlDialog.value = false
  }
}

const darkModel = computed({
  get: () => (dark.value === 'system' ? 'system' : dark.value ? 'dark' : 'light'),
  set: (v) => {
    if (v === 'dark') {
      dark.value = true
    } else if (v === 'light') {
      dark.value = false
    } else {
      dark.value = 'system'
    }
  },
})

const themes = computed(() => [
  {
    text: t('setting.theme.dark'),
    value: 'dark',
  },
  {
    text: t('setting.theme.light'),
    value: 'light',
  },
  {
    text: t('setting.theme.system'),
    value: 'system',
  },
])

const backgroundImageFits = computed(() => [
  { value: 'cover', text: t('setting.backgroundImageFit.cover') },
  { value: 'contain', text: t('setting.backgroundImageFit.contain') },
])
const backgroundTypes = computed(() => [
  { value: BackgroundType.NONE, text: t('setting.backgroundTypes.none') },
  { value: BackgroundType.IMAGE, text: t('setting.backgroundTypes.image') },
  { value: BackgroundType.VIDEO, text: t('setting.backgroundTypes.video') },
])
function selectImage() {
  showOpenDialog({
    title: t('theme.selectImage'),
    properties: ['openFile'],
    filters: [
      {
        name: 'image',
        extensions: ['png', 'jpg', 'gif', 'webp'],
      },
    ],
  }).then((v) => {
    const imagePath = v.filePaths[0]
    if (imagePath) {
      setBackgroundImage(imagePath)
    }
  })
}
const settingDesktopBackground = ref(false)
async function applyDesktopBackground() {
  if (settingDesktopBackground.value) return
  settingDesktopBackground.value = true
  try {
    await setBackgroundToDesktop()
  } finally {
    settingDesktopBackground.value = false
  }
}
function clearImage() {
  clearBackgroundImage()
}

// Disco: background video. Only a local file — the theme service copies it
// into the launcher's own data folder (theme-media), so the setting never
// depends on the original path. No URL input: an arbitrary remote URL is a
// tracking vector and cannot be size-checked.
function selectVideo() {
  showOpenDialog({
    title: t('theme.selectVideo'),
    properties: ['openFile'],
    filters: [
      {
        name: 'video',
        extensions: ['mp4', 'webm'],
      },
    ],
  }).then((v) => {
    const videoPath = v.filePaths[0]
    if (!videoPath) return
    setBackgroundImage(videoPath).catch((e) => {
      notify({
        level: 'error',
        title: t('setting.backgroundVideoFailed'),
        body: String((e as any)?.message ?? e),
      })
    })
  })
}
function clearVideo() {
  clearBackgroundImage()
}

// Disco: video sound. The theme stores a 0..1 fraction (what <video>.volume
// takes); the slider speaks 0-100 like the rest of the launcher.
const volumePercent = computed<number>({
  get: () => Math.round((volume.value ?? 0) * 100),
  set: (v: number) => {
    volume.value = Math.max(0, Math.min(100, Math.round(v))) / 100
  },
})
function toggleVideoMute() {
  // One press mutes, the next restores the last audible level.
  if (volumePercent.value > 0) {
    volume.value = 0
    return
  }
  volume.value = 30 / 100
}

// When the user leaves the video type, offer to delete the copied file: it is
// the only place that video lives, and it can be tens of megabytes.
const videoCleanupShown = ref(false)
watch(backgroundType, (type, previous) => {
  if (type === BackgroundType.VIDEO || previous !== BackgroundType.VIDEO) return
  if (!backgroundImage.value) return
  videoCleanupShown.value = true
})
async function doVideoCleanup() {
  videoCleanupShown.value = false
  await clearBackgroundImage()
}
function skipVideoCleanup() {
  videoCleanupShown.value = false
}

function onExportTheme() {
  showSaveDialog({
    title: t('setting.themeExport'),
    filters: [
      {
        name: 'xtheme',
        extensions: ['xtheme'],
      },
    ],
  }).then((v) => {
    if (v.filePath) {
      exportTheme(v.filePath)
    }
  })
}

function onImportTheme() {
  showOpenDialog({
    title: t('setting.themeImport'),
    properties: ['openFile'],
    filters: [
      {
        name: 'xtheme',
        extensions: ['xtheme'],
      },
    ],
  }).then((v) => {
    if (v.filePaths[0]) {
      importTheme(v.filePaths[0])
    }
  })
}

function onSelectFont() {
  showOpenDialog({
    title: t('setting.themeSelectFont'),
    defaultPath: defaultFontFolder.value,
    properties: ['openFile'],
    filters: [
      {
        name: 'font',
        extensions: ['ttf', 'otf', 'woff', 'woff2'],
      },
    ],
  }).then((v) => {
    if (v.filePaths[0]) {
      setFont(v.filePaths[0])
    }
  })
}

function onRevertFont() {
  resetFont()
}
</script>

<style scoped>
.color-theme-row {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  min-height: 56px;
}

.color-theme-row__reset {
  display: flex;
  align-items: center;
  margin-right: 16px;
  flex-shrink: 0;
}

.color-theme-row__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.color-theme-row__title {
  font-size: 1rem;
  font-weight: 400;
  line-height: 1.5;
}

.color-theme-row__subtitle {
  font-size: 0.875rem;
  opacity: 0.7;
  line-height: 1.4;
}

.color-theme-row__colors {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
  margin-left: 16px;
}

/* Disco: video sound slider + mute button. Same square, thin-track look as the
   Minecraft settings sliders, so both places read as one control family. */
.appearance-slider {
  flex: 1 1 auto;
  min-width: 120px;
  max-width: 260px;
}

.appearance-slider__value {
  min-width: 34px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-size: 0.8rem;
  opacity: 0.85;
}

.appearance-slider :deep(.v-slider-thumb) {
  border-radius: 2px;
  height: 14px;
  width: 8px;
}

.appearance-slider :deep(.v-slider-track__fill),
.appearance-slider :deep(.v-slider-track__background) {
  height: 3px;
}

.appearance-slider :deep(.v-slider-thumb__label) {
  border-radius: 3px;
}

.appearance-audio-mute {
  border-radius: 0;
  min-width: 40px;
  width: 40px;
  height: 40px;
}
</style>
