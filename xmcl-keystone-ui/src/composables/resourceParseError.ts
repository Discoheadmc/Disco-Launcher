import { ResourceErrorAction, ResourceErrorActionTuple } from '@xmcl/resource'
import { ResourceState, SharedState } from '@xmcl/runtime-api'
import { Ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { basename } from '@/util/basename'
import { useNotifier } from './notifier'

export function useResourceParseErrorNotifier(state: Ref<SharedState<ResourceState> | undefined>) {
  const { t } = useI18n()
  const { notify } = useNotifier()

  watch(state, (s, _, onCleanup) => {
    if (!s) return
    const handler = (ops: ResourceErrorActionTuple[]) => {
      for (const [payload, action] of ops) {
        if (action !== ResourceErrorAction.Upsert) continue
        const err = payload as { path: string; code: string }
        if (!err?.path) continue
        notify({
          level: 'warning',
          icon: 'broken_image',
          title: t('resourceError.title', { file: basename(err.path) }),
          body: t('resourceError.body', { path: err.path, code: err.code }),
        })
      }
    }
    s.subscribe('errorsUpdates', handler)
    onCleanup(() => {
      s.unsubscribe('errorsUpdates', handler)
    })
  }, { immediate: true })
}
