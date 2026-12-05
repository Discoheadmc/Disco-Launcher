import { useEventListener } from '@vueuse/core'
import { Ref } from 'vue'

export function useTextFieldBehavior(
  searchTextField: Ref<any>,
  searchTextFieldFocused: Ref<boolean>,
) {
  useEventListener(
    document,
    'keydown',
    (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'KeyF') {
        e.preventDefault()
        searchTextField.value?.focus()
      }
      if (searchTextFieldFocused.value && e.ctrlKey && e.code === 'KeyA') {
        e.preventDefault()
        e.stopPropagation()
        searchTextField.value?.$el.querySelector('input')?.select()
      }
      if (searchTextFieldFocused.value && e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        searchTextField.value?.blur()
      }
    },
    { capture: true },
  )
}
