<script lang="ts" setup>
import VersionInput, { VersionItem } from './VersionInput.vue'
import { useMinecraftVersions } from '@/composables/version'
import { useSettings } from '@/composables/setting'
import { getPickerGameVersionIds } from '@/util/gameVersion'
import { BuiltinImages } from '../constant'

const props = defineProps<{
  value: string
}>()
const { versions: vers, isValidating, release, mutate, error } = useMinecraftVersions()
const { showMinecraftSnapshots } = useSettings()
const { t } = useI18n()
const items = computed(() => {
  const typeOf = new Map(vers.value.map(v => [v.id, v.type]))
  const ids = getPickerGameVersionIds(vers.value, props.value, showMinecraftSnapshots.value)
  return ids.map(id => {
    const type = typeOf.get(id) ?? 'release'
    const tag = type === 'release' ? t('minecraftVersion.release') : type === 'snapshot' ? t('minecraftVersion.snapshot') : t('minecraftVersion.old')
    return markRaw({ tag, tagColor: type === 'release' ? 'primary' : '', name: id } as VersionItem)
  })
})

const emit = defineEmits<{
  (event: 'input', value: string): void
}>()
</script>

<template>
  <VersionInput
    :icon="BuiltinImages.minecraft"
    title="Minecraft"
    url="https://minecraft.net"
    :is-clearable="false"
    :items="items"
    :error="error"
    :refreshing="isValidating"
    :has-snapshot="false"
    :placeholder="''"
    :value="value"
    @refresh="mutate()"
    @input="emit('input', $event)"
  />
</template>
