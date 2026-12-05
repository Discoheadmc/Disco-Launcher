import { computed } from 'vue'
import { AUTHORITY_MICROSOFT } from '@xmcl/runtime-api'

import { kUserContext } from '@/composables/user'
import { injection } from '@/util/inject'

export function useHasMinecraftLicense() {
  const { userProfile } = injection(kUserContext)
  const hasMinecraftLicense = computed(() => {
    const profile = userProfile.value
    if (!profile || profile.authority !== AUTHORITY_MICROSOFT) return false
    return Object.values(profile.profiles).some((p) => !!p.id)
  })
  return { hasMinecraftLicense }
}
