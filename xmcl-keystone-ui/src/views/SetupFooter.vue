<template>
  <div class="setup-footer flex-shrink-0">
    <v-divider />
    <div class="setup-footer__row">
      <div class="setup-footer__left">
        <v-btn
          v-if="prev"
          data-testid="setup-prev"
          :disabled="disabled"
          :loading="loading"
          size="large"
          variant="tonal"
          @click="emit('prev')"
        >
          {{ t('shared.previous') }}
        </v-btn>
        <span v-if="finish && finishHint" class="setup-footer__hint">
          {{ finishHint }}
        </span>
      </div>
      <v-btn
        v-if="next"
        data-testid="setup-next"
        color="primary"
        :disabled="disabled"
        :loading="loading"
        size="large"
        @click="emit('next')"
      >
        {{ finish ? t('confirm') : t('shared.next') }}
      </v-btn>
    </div>
  </div>
</template>

<script lang="ts" setup>
const props = defineProps<{
  disabled?: boolean
  loading: boolean
  finish?: boolean
  prev?: boolean
  next?: boolean
  finishHint?: string
}>()
const emit = defineEmits<{
  (event: 'next'): void
  (event: 'prev'): void
}>()
const { t } = useI18n()
</script>

<style scoped>
.setup-footer {
  background: rgb(var(--v-theme-surface));
}

.setup-footer__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: 12px 16px;
}

.setup-footer__left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.setup-footer__hint {
  font-size: 0.8rem;
  opacity: 0.7;
}

.setup-footer :deep(.v-btn) {
  transition:
    filter 0.18s ease,
    transform 0.18s ease;
}

.setup-footer :deep(.v-btn:hover) {
  filter: brightness(1.04);
}

.setup-footer :deep(.v-btn:active) {
  transform: scale(0.99);
}

@media (prefers-reduced-motion: reduce) {
  .setup-footer :deep(.v-btn) {
    transition: none;
  }
}
</style>