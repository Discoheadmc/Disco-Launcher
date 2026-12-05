<template>
  <div class="setup-step-content">
    <v-text-field
      v-model="search"
      data-testid="setup-locale-search"
      variant="outlined"
      density="compact"
      hide-details
      clearable
      :placeholder="t('setup.locale.search')"
      :aria-label="t('setup.locale.search')"
      prepend-inner-icon="search"
    />
    <v-list
      bg-color="transparent"
      class="setup-locale-list pa-0"
      lines="one"
    >
      <v-list-item
        v-for="l of filteredLocales"
        :key="l.value"
        data-testid="setup-locale-select"
        class="setup-locale-item"
        :class="{ 'setup-locale-item--active': l.value === modelValue }"
        :active="l.value === modelValue"
        @click="emit('update:modelValue', l.value)"
      >
        <template #prepend>
          <span class="setup-locale-item__code">{{ l.value }}</span>
        </template>
        <v-list-item-title>{{ l.text }}</v-list-item-title>
        <template #append>
          <v-icon v-if="l.value === modelValue" color="primary">check</v-icon>
        </template>
      </v-list-item>
      <v-list-item v-if="filteredLocales.length === 0">
        <v-list-item-title class="opacity-70">
          {{ t('setup.locale.noResult') }}
        </v-list-item-title>
      </v-list-item>
    </v-list>
  </div>
</template>

<script lang="ts" setup>
import localMapping from '../../../assets/locales.json'

defineProps<{ modelValue: string }>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
}>()

const { t } = useI18n()

const search = ref('')

const allLocales = Object.entries(localMapping).map(([key, value]) => ({
  text: value as string,
  value: key,
}))

const filteredLocales = computed(() => {
  const query = search.value.trim().toLowerCase()
  if (!query) { return allLocales }
  return allLocales.filter(l =>
    l.value.toLowerCase().includes(query) || l.text.toLowerCase().includes(query),
  )
})
</script>

<style scoped>
.setup-locale-list {
  max-height: 320px;
  overflow-y: auto;
  margin-top: 8px;
}

.setup-locale-item {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 0;
  margin-bottom: 4px;
}

.setup-locale-item--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.1);
}

.setup-locale-item__code {
  font-size: 0.7rem;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
  margin-right: 10px;
  min-width: 34px;
}
</style>