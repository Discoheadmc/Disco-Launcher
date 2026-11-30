<template>
  <div
    data-testid="setup-appearance"
    class="setup-step-content"
    role="radiogroup"
    :aria-label="t('setup.appearance.name')"
  >
    <div class="setup-theme-cards">
      <button
        v-for="theme of themes"
        :key="theme.value"
        type="button"
        class="setup-theme-card"
        :class="{ 'setup-theme-card--active': data.theme === theme.value }"
        role="radio"
        :aria-checked="data.theme === theme.value"
        @click="data.theme = theme.value"
      >
        <span class="setup-theme-card__preview" :class="`setup-theme-card__preview--${theme.value}`" aria-hidden="true">
          <span class="setup-theme-card__bar" />
          <span class="setup-theme-card__side" />
          <span class="setup-theme-card__half" />
        </span>
        <span class="setup-theme-card__name">{{ theme.text }}</span>
      </button>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { kTheme } from '@/composables/theme'
import { injection } from '@/util/inject'

const data = injection('setup' as any) as any

const { t } = useI18n()

const themes = computed(() => [
  {
    text: t('setting.theme.system'),
    value: 'system',
  },
  {
    text: t('setting.theme.dark'),
    value: 'dark',
  },
  {
    text: t('setting.theme.light'),
    value: 'light',
  },
])
</script>

<style scoped>
.setup-theme-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.setup-theme-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 2px solid rgba(var(--v-theme-on-surface), 0.18);
  border-radius: 0;
  background: rgba(var(--v-theme-on-surface), 0.04);
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
  text-align: left;
}

.setup-theme-card--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.1);
}

.setup-theme-card:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

/* Mini previews: bar + side strip + background, using the theme's own colors */
.setup-theme-card__preview {
  position: relative;
  display: block;
  height: 64px;
  overflow: hidden;
}

.setup-theme-card__bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 12px;
}

.setup-theme-card__side {
  position: absolute;
  top: 12px;
  bottom: 0;
  left: 0;
  width: 18px;
}

.setup-theme-card__preview--dark {
  background: #181818;
}

.setup-theme-card__preview--dark .setup-theme-card__bar {
  background: #14120d;
}

.setup-theme-card__preview--dark .setup-theme-card__side {
  background: #14120d;
}

.setup-theme-card__preview--light {
  background: #ffffff;
}

.setup-theme-card__preview--light .setup-theme-card__bar {
  background: #e0e0e0;
}

.setup-theme-card__preview--light .setup-theme-card__side {
  background: #f5f5f5;
}

/* System: hard 50/50 split (dark top, light bottom) - no gradients */
.setup-theme-card__preview--system {
  background: #ffffff;
}

.setup-theme-card__preview--system .setup-theme-card__bar {
  background: #14120d;
}

.setup-theme-card__preview--system .setup-theme-card__side {
  background: #14120d;
}

.setup-theme-card__preview--system .setup-theme-card__half {
  position: absolute;
  left: 18px;
  right: 0;
  top: 50%;
  bottom: 0;
  background: #f5f5f5;
}

.setup-theme-card__half {
  display: none;
}

.setup-theme-card__name {
  font-size: 0.875rem;
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .setup-theme-card {
    transition: none;
  }
}
</style>