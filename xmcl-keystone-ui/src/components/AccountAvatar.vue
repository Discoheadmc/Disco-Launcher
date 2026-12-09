<template>
  <PlayerAvatar
    class="overflow-hidden rounded-full"
    :src="dataUrl"
    :dimension="dimension"
  />
</template>

<script lang="ts" setup>
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useSkinTextureUrl } from '@/composables/skinTexture'
import { computed } from 'vue'

const props = defineProps<{
  url?: string
  authority?: string
  profileId?: string
  dimension: number
}>()

const { dataUrl } = useSkinTextureUrl(
  computed(() => props.url),
  computed(() => props.authority),
  computed(() => props.profileId),
)
</script>