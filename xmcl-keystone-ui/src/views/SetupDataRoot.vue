<template>
  <div
    data-testid="setup-data-root"
    class="setup-step-content"
  >
    <div class="setup-path-row">
      <div class="setup-path-row__info">
        <div class="setup-path-row__label">{{ t('setup.path') }}</div>
        <div class="setup-path-row__value">{{ modelValue }}</div>
      </div>
      <div class="setup-path-row__actions">
        <v-btn
          :disabled="modelValue === defaultPath"
          variant="tonal"
          @click="restore"
        >
          {{ t('setup.defaultPath') }}
        </v-btn>
        <v-btn color="primary" variant="flat" @click="browse">
          {{ t('shared.browse') }}
        </v-btn>
      </div>
    </div>

    <v-alert v-if="error" class="my-2" :type="isWarning ? 'warning' : 'error'" variant="tonal">
      {{ errorText }}
    </v-alert>

    <div class="setup-drives__header">{{ t('setup.dataRoot.drives') }}</div>
    <div class="setup-drives">
      <button
        v-for="d of readyDrives"
        :key="d.mounted"
        type="button"
        class="setup-drive"
        :class="{ 'setup-drive--active': d.selectedPath === modelValue }"
        @click="onSelect(d)"
      >
        <span class="setup-drive__head">
          <v-icon size="18">storage</v-icon>
          <span class="setup-drive__name">{{ d.mounted }}</span>
          <span class="setup-drive__path">{{ d.selectedPath }}</span>
        </span>
        <span class="setup-drive__bar">
          <span class="setup-drive__bar-fill" :style="{ width: usagePercent(d) + '%' }" />
        </span>
        <span class="setup-drive__size">{{ formatFree(d) }}</span>
      </button>
      <div v-if="readyDrives.length === 0" class="setup-drives__empty">
        {{ t('setup.dataRoot.noDrives') }}
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useGetDataDirErrorText } from '@/composables/dataRootErrors'
import { DATA_ROOT_WARNING_CODES, Drive, InvalidDirectoryErrorCode } from '@xmcl/runtime-api'

const props = defineProps<{
  defaultPath: string
  drives: Drive[]
  modelValue: string
  error: InvalidDirectoryErrorCode
}>()
const emit = defineEmits<{
  (event: 'update:modelValue', path: string): void
}>()
const { showOpenDialog } = windowController
const { t } = useI18n()

const getDataDirErrorText = useGetDataDirErrorText()

const errorText = computed(() => getDataDirErrorText(props.error))
const isWarning = computed(() => !!props.error && DATA_ROOT_WARNING_CODES.includes(props.error))

/** Drives with no capacity (no media / not ready) are hidden entirely. */
const readyDrives = computed(() => props.drives.filter(d => (d.available + d.used) > 0))

const KIB = 1024
const MIB = KIB * 1024
const GIB = MIB * 1024

/** 1024-based readable sizes: "129.96 GB free of 454.36 GB". */
function formatBytes(bytes: number) {
  if (bytes >= GIB) { return (bytes / GIB).toFixed(2) + ' GB' }
  if (bytes >= MIB) { return (bytes / MIB).toFixed(1) + ' MB' }
  return Math.round(bytes / KIB) + ' KB'
}

function formatFree(d: Drive) {
  const total = d.available + d.used
  return t('setup.dataRoot.freeOf', {
    free: formatBytes(d.available),
    total: formatBytes(total),
  })
}

function usagePercent(d: Drive) {
  const total = d.available + d.used
  if (total <= 0) { return 0 }
  return Math.round((d.used / total) * 100)
}

async function browse() {
  const { filePaths } = await showOpenDialog({
    title: t('shared.browse'),
    defaultPath: props.modelValue,
    properties: ['openDirectory', 'createDirectory'],
  })
  if (filePaths && filePaths.length !== 0) {
    emit('update:modelValue', filePaths[0])
  }
}

function onSelect(drive: Drive) {
  emit('update:modelValue', drive.selectedPath)
}

function restore() {
  emit('update:modelValue', props.defaultPath)
}
</script>

<style scoped>
.setup-path-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.setup-path-row__label {
  font-size: 0.8rem;
  opacity: 0.7;
  margin-bottom: 2px;
}

.setup-path-row__value {
  font-size: 0.875rem;
  word-break: break-all;
}

.setup-path-row__actions {
  display: flex;
  gap: 8px;
}

.setup-drives__header {
  font-size: 0.8rem;
  opacity: 0.7;
  margin: 16px 0 8px;
}

.setup-drives {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 8px;
}

.setup-drive {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border: 2px solid rgba(var(--v-theme-on-surface), 0.15);
  border-radius: 0;
  background: rgba(var(--v-theme-on-surface), 0.04);
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
  text-align: left;
}

.setup-drive--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.1);
}

.setup-drive:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.setup-drive__head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.setup-drive__name {
  font-weight: 600;
}

.setup-drive__path {
  font-size: 0.75rem;
  opacity: 0.6;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.setup-drive__bar {
  position: relative;
  display: block;
  height: 6px;
  background: rgba(var(--v-theme-on-surface), 0.12);
}

.setup-drive__bar-fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: rgb(var(--v-theme-primary));
}

.setup-drive__size {
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}

.setup-drives__empty {
  grid-column: 1 / -1;
  font-size: 0.85rem;
  opacity: 0.7;
  padding: 16px 0;
}
</style>