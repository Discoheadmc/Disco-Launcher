<template>
  <div
    v-if="showHint"
    class="mc-keys"
    data-testid="mc-keys-hint"
  >
    <div class="mc-keys__text">
      {{ t('setting.uiLayout.mcKeysHint') }}
    </div>
    <button
      type="button"
      class="mc-keys__close"
      :aria-label="t('shared.cancel')"
      data-testid="mc-keys-hint-close"
      @click="dismissHint"
    >
      <v-icon size="14">close</v-icon>
    </button>
  </div>

  <div
    v-else-if="active"
    class="mc-keys mc-keys--active"
    data-testid="mc-keys-active"
  >
    <div class="mc-keys__text">
      {{ t('setting.uiLayout.mcKeysActive') }}
    </div>
    <button
      type="button"
      class="mc-keys__close"
      :aria-label="t('shared.cancel')"
      data-testid="mc-keys-close"
      @click="active = false"
    >
      <v-icon size="14">close</v-icon>
    </button>
  </div>
</template>

<script lang="ts" setup>
import { kInstances } from '@/composables/instances'
import { kInstance } from '@/composables/instance'
import { injection } from '@/util/inject'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

const { t } = useI18n()
const route = useRoute()
const { instances } = injection(kInstances)
const { select } = injection(kInstance)

const active = ref(false)
const dismissed = ref(false)

const onInstanceScreen = computed(() => route.path === '/')
const showHint = computed(() => onInstanceScreen.value && !active.value && !dismissed.value)

function dismissHint() {
  dismissed.value = true
}

function toggle(next: boolean) {
  active.value = next
  if (next) {
    dismissed.value = true
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented) return
  const target = e.target as HTMLElement | null
  const tag = target?.tagName ?? ''
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return

  if (e.key === 'Escape') {
    if (!active.value) return
    e.preventDefault()
    e.stopImmediatePropagation()
    toggle(false)
    return
  }

  if (e.key === 'Enter' && !active.value) {
    if (!onInstanceScreen.value) return
    e.preventDefault()
    toggle(true)
    return
  }

  if (!active.value) return
  const index = Number(e.key)
  if (!Number.isInteger(index) || index < 1) return
  const list = instances.value
  if (index > list.length) return
  e.preventDefault()
  select(list[index - 1].path)
}

onMounted(() => window.addEventListener('keydown', onKeydown, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true))

watch(onInstanceScreen, (onInstance) => {
  if (!onInstance && active.value) toggle(false)
})
</script>

<style scoped>
.mc-keys {
  position: absolute;
  /* Below the inventory window strip (28px) so the two never overlap. */
  top: 38px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 12px;
  background: rgba(0, 0, 0, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 2px;
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.78rem;
  max-width: min(90%, 460px);
}

.mc-keys--active {
  border-color: rgba(var(--v-theme-primary), 0.7);
  box-shadow: none;
}

.mc-keys__text {
  line-height: 1.25;
}

.mc-keys__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  color: inherit;
  cursor: pointer;
  opacity: 0.8;
}

.mc-keys__close:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.12);
}
</style>
