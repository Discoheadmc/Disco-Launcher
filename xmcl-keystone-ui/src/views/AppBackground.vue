<template>
  <div class="absolute z-0 h-full w-full">
    <transition
      name="fade-transition"
    >
      <video
        v-if="customBackgroundVideo && backgroundVisible"
        ref="videoRef"
        :key="`custom-video-${customBackgroundVideo}`"
        class="absolute z-0 h-full w-full object-cover"
        :style="{ filter: `blur(${blur}px)`, 'object-fit': backgroundImageFit }"
        :src="videoBlocked ? '' : customBackgroundVideo"
        autoplay
        loop
        playsinline
        :muted="isMuted"
      />
      <Particles
        v-else-if="backgroundVisible && backgroundType === BackgroundType.PARTICLE"
        color="#dedede"
        class="absolute z-0 h-full w-full"
        :style="{ filter: `blur(${blur}px)` }"
        :click-mode="particleMode"
      />
      <Halo
        v-else-if="backgroundVisible && backgroundType === BackgroundType.HALO"
        class="absolute z-0 h-full w-full"
        :style="{ filter: `blur(${blur}px)` }"
      />
      <img
        v-else-if="backgroundVisible && backgroundImage?.type === 'image' && backgroundType === BackgroundType.IMAGE"
        :key="backgroundImage.url"
        :src="backgroundImage.url"
        class="absolute z-0 h-full w-full"
        :style="{ filter: `blur(${blur}px)`, 'object-fit': backgroundImageFit }"
      >
      <video
        v-else-if="backgroundVisible && backgroundImage?.type === 'video' && backgroundType === BackgroundType.VIDEO"
        ref="videoRef"
        :key="`video-${backgroundImage.url}`"
        class="absolute z-0 h-full w-full object-cover"
        :style="{ filter: `blur(${blur}px)`, 'object-fit': backgroundImageFit }"
        :src="videoBlocked ? '' : backgroundImage.url"
        autoplay
        loop
        playsinline
        :muted="isMuted"
        @error="onVideoError"
        @playing="onVideoPlaying"
      />
    </transition>

    <transition
      name="fade-transition"
    >
      <div
        v-if="!backgroundVisible"
        class="z-3 absolute h-full w-full"
        :style="{ 'background': backgroundColor }"
      />
      <div
        v-else
        class="z-3 absolute h-full w-full"
        :style="{ 'background': overlayColor, opacity: backgroundDimmerPercent }"
      />
    </transition>
  </div>
</template>
<script lang="ts" setup>
import { injection } from '@/util/inject'
import { kTheme, BackgroundType } from '@/composables/theme'
import { kInstanceLaunch } from '@/composables/instanceLaunch'
import { kCustomCss } from '@/composables/customCss'
import { backgroundVideoError } from '@/composables/backgroundVideo'
import { getBackgroundPageEnabled, getBackgroundPageGroup } from '@/util/backgroundPage'
import { useSettings } from '@/composables/setting'
import { useRoute } from 'vue-router'
import { defineAsyncComponent, computed, inject, ref, watch } from 'vue'

// Disco (memory): Halo pulls in `three` (~0.5 MB of JS plus its WebGL
// runtime and shader programs) and Particles pulls in the particle canvas
// engine. Both are only ever needed when the user actually picks that
// background, so keep them out of the initial bundle - the chunk is fetched
// the first time that background type is selected, not on every launch.
const Halo = defineAsyncComponent(() => import('@/components/Halo.vue'))
const Particles = defineAsyncComponent(() => import('@/components/Particles.vue'))

const customCss = inject(kCustomCss)
const customBackgroundVideo = computed(() => customCss?.customBackgroundVideo.value || '')

const { sideBarColor, backgroundColorOverlay, backgroundColor, blur, backgroundImage, backgroundType, particleMode, backgroundImageFit, volume } = injection(kTheme)
const videoRef = ref(null as null | HTMLVideoElement)
const isMuted = computed(() => volume.value <= 0)

const route = useRoute()
const {
  backgroundHomePage,
  backgroundInstancePages,
  backgroundStorePage,
  backgroundSettingsPage,
  backgroundAccountPage,
  backgroundDimmer,
} = useSettings()

const backgroundEnabled = computed(() => getBackgroundPageEnabled(getBackgroundPageGroup(route.path), {
  home: backgroundHomePage.value,
  instance: backgroundInstancePages.value,
  store: backgroundStorePage.value,
  settings: backgroundSettingsPage.value,
  account: backgroundAccountPage.value,
}))

const backgroundMedia = computed(() =>
  !!customBackgroundVideo.value
  || backgroundType.value === BackgroundType.PARTICLE
  || backgroundType.value === BackgroundType.HALO
  || (backgroundImage.value?.type === 'image' && backgroundType.value === BackgroundType.IMAGE)
  || (backgroundImage.value?.type === 'video' && backgroundType.value === BackgroundType.VIDEO),
)

const backgroundVisible = computed(() => backgroundEnabled.value
  && backgroundType.value !== BackgroundType.NONE
  && backgroundMedia.value)

const overlayColor = computed(() => (backgroundColorOverlay.value ? backgroundColor.value : 'rgba(0, 0, 0, 1)'))
const backgroundDimmerPercent = computed(() => backgroundDimmer.value / 100)

watch(volume, (newVolume) => {
  if (videoRef.value) {
    videoRef.value.volume = newVolume
  }
})

const { gameProcesses } = injection(kInstanceLaunch)

// Disco: the background video is fully UNLOADED (not merely paused) whenever
// it is not actually visible — while a game runs, while the window is
// minimized/hidden, and while the window lost focus. A paused <video> keeps
// its decoded frames, network buffer and GPU texture resident (tens of MB for
// a large file); removing the src releases them. The bound src is restored
// when the video becomes visible again, which reloads it from the local cache
// and resumes playback.
function onVideoError() {
  backgroundVideoError.value = 'play'
}
function onVideoPlaying() {
  backgroundVideoError.value = ''
}

const videoBlocked = ref(false)

// Disco: the visibility state of this window is driven by events, not by
// reading `document.visibilityState` on demand. In this app the renderer's
// page visibility does not reliably flip back to "visible" after the main
// process re-shows the window, which would keep the video permanently
// unloaded. A window that holds focus is never minimized or occluded, so a
// focus event is treated as proof of visibility.
const documentHidden = ref(document.visibilityState === 'hidden')

function syncVideoPlayback() {
  const video = videoRef.value
  const blocked = gameProcesses.value.length > 0
    || documentHidden.value
    || !windowFocused.value
  if (!video) return
  // Only unload a video that is actually loaded. Stripping the src of a video
  // that has not loaded yet would leave it permanently blank until some other
  // event fires (e.g. a launcher that starts while another app has focus
  // would never show its background video).
  if (blocked) {
    if (video.getAttribute('src')) {
      videoBlocked.value = true
      video.pause()
      // Poll for the window's return with requestAnimationFrame: rAF only runs
      // while the page is actually visible, so a hidden window costs nothing.
      scheduleResumePoll()
    }
  } else {
    videoBlocked.value = false
    if (video.paused) {
      video.play().catch(() => undefined)
    }
  }
}

let resumeRaf = 0
function scheduleResumePoll() {
  if (resumeRaf) { return }
  const tick = () => {
    resumeRaf = 0
    // rAF only runs while the page is really visible: that itself is proof the
    // window is back. Trust it even when visibilityState did not update.
    if (documentHidden.value && document.visibilityState !== 'hidden' && gameProcesses.value.length === 0) {
      documentHidden.value = false
      windowFocused.value = true
    }
    syncVideoPlayback()
    if (videoBlocked.value) { scheduleResumePoll() }
  }
  resumeRaf = requestAnimationFrame(tick)
}

watch(computed(() => gameProcesses.value.length), syncVideoPlayback)

const windowFocused = ref(true)
function onFocus() {
  // A focused window is neither minimized nor occluded: clear the stale
  // "hidden" flag the renderer may still carry after mainWin.show().
  windowFocused.value = true
  documentHidden.value = false
  syncVideoPlayback()
}
function onBlur() { windowFocused.value = false; syncVideoPlayback() }
function onVisibilityChange() {
  documentHidden.value = document.visibilityState === 'hidden'
  syncVideoPlayback()
}

onMounted(() => {
  window.addEventListener('focus', onFocus)
  window.addEventListener('blur', onBlur)
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onBeforeUnmount(() => {
  window.removeEventListener('focus', onFocus)
  window.removeEventListener('blur', onBlur)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (resumeRaf) { cancelAnimationFrame(resumeRaf); resumeRaf = 0 }
})

watch(videoRef, (v) => {
  if (v) {
    v.volume = volume.value
    syncVideoPlayback()
  }
})

onMounted(() => {
  if (videoRef.value) {
    videoRef.value.volume = volume.value
  }
})

// Disco (memory): this watcher only existed to log the background switches to
// the console. Debug logging here runs on every background change and keeps
// the previous media URL referenced, so drop it entirely.


</script>
<style scoped>
.img-container {
  background: radial-gradient(ellipse at top right, transparent, v-bind(sideBarColor) 72%);
  position: absolute;
  min-width: 100%;
  min-height: 100%;
  z-index: 4;
}
</style>
