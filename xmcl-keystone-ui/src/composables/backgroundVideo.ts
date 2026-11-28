import { ref } from 'vue'

/**
 * Disco: the last error reported by the background <video> element.
 *
 * AppBackground sets this when the current background video cannot be loaded
 * or decoded, and clears it once playback starts again. The appearance
 * settings read it to show a short warning above the background type.
 * A module-level ref keeps both sides on the same instance without a provider.
 */
export const backgroundVideoError = ref('')