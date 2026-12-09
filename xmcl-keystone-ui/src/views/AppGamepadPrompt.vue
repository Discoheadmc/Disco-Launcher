<template>
  <div>
    <AppGamepadQuickMenu />
    <AppGamepadModDialog />
    <AppGamepadSteamDeckDialog />
  </div>
</template>

<script lang="ts" setup>
import { computed, provide, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useGamepad, kGamepad } from '@/composables/gamepad'
import { useCommandPaletteVisible } from '@/composables/commandPalette'
import { useDialog } from '@/composables/dialog'
import AppGamepadQuickMenu from './AppGamepadQuickMenu.vue'
import AppGamepadModDialog from './AppGamepadModDialog.vue'
import AppGamepadSteamDeckDialog from './AppGamepadSteamDeckDialog.vue'

const router = useRouter()
const paletteShown = useCommandPaletteVisible()
const openPalette = () => { paletteShown.value = true }

const { isShown: taskShown, show: showTasks, hide: hideTasks } = useDialog('task')
const toggleTasks = () => (taskShown.value ? hideTasks() : showTasks())

const ROUTES = ['/me', '/store', '/', '/setting']
function navigateTab(direction: 'prev' | 'next') {
  const currentPath = router.currentRoute.value.path
  let idx = ROUTES.indexOf(currentPath)
  if (idx === -1) {
    idx = ROUTES.findIndex((r) => r !== '/' && currentPath.startsWith(r))
    if (idx === -1) idx = 0
  }
  idx = direction === 'next' ? (idx + 1) % ROUTES.length : (idx - 1 + ROUTES.length) % ROUTES.length
  router.push(ROUTES[idx])
}

const gamepad = useGamepad({
  actions: {
    navigateTab,
    openTasks: toggleTasks,
    quickAction: openPalette,
    back: () => router.back(),
  },
  onEnablePrompt: openPalette,
})
provide(kGamepad, gamepad)

const isActive = computed(() => gamepad.enabled.value && gamepad.connected.value)
watch(
  isActive,
  (active) => {
    document.documentElement.classList.toggle('gamepad-active', active)
  },
  { immediate: true },
)
</script>
