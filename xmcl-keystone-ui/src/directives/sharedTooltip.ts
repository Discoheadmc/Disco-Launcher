import { SharedTooltipData, pruneTooltipStack, useSharedTooltipData } from '@/composables/sharedTooltip'
import { Directive, DirectiveBinding, EffectScope, effectScope, markRaw, watchEffect } from 'vue'

export type VSharedTooltipParam = {
  text?: string
  ariaLabel?: string
  items?: Array<{ icon: string; text: string }>
  color?: string
  list?: Array<string>
  direction?: 'top' | 'bottom' | 'left' | 'right'
} | string

const { blocked, stack, setValue } = useSharedTooltipData()

interface AttachedListeners {
  onEnter: (e?: Event) => void
  onLeave: (e?: Event) => void
  onClick: (e?: Event) => void
}

const LISTENERS_KEY = Symbol('vSharedTooltip.listeners')
const BINDING_KEY = Symbol('vSharedTooltip.binding')
const ARIA_OWNED_KEY = Symbol('vSharedTooltip.ariaOwned')
const ARIA_SCOPE_KEY = Symbol('vSharedTooltip.ariaScope')

type AttachedEl = HTMLElement & {
  [LISTENERS_KEY]?: AttachedListeners
  [BINDING_KEY]?: DirectiveBinding<((v?: any) => VSharedTooltipParam) | VSharedTooltipParam | undefined>
  [ARIA_OWNED_KEY]?: boolean
  [ARIA_SCOPE_KEY]?: EffectScope
}

function removeFromStack(el: HTMLElement) {
  const next: SharedTooltipData[] = []
  for (const item of stack.value) {
    const target = item.el?.deref()
    if (!target) continue
    if (target === el) continue
    if (!target.isConnected) continue
    next.push(item)
  }
  if (next.length !== stack.value.length) {
    stack.value = next
  }
}

function buildData(el: HTMLElement, bindings: DirectiveBinding<any>): SharedTooltipData | undefined {
  const newData: SharedTooltipData = {
    text: '',
    direction: 'top',
    x: 0,
    y: 0,
    color: 'black',
    items: undefined,
    list: undefined,
    el: new WeakRef(el),
  }

  function assign(val: VSharedTooltipParam) {
    if (typeof val === 'string') {
      newData.text = val
    } else {
      newData.text = val.text || ''
      newData.items = val.items
      newData.color = val.color || ''
      newData.list = val.list
      newData.direction = val.direction || 'top'
    }
  }

  const val = bindings.value
  if (typeof val === 'string') {
    newData.text = val
  } else if (typeof val === 'function') {
    const result = val()
    if (result === undefined || result === null) return undefined
    assign(result)
  } else if (typeof val === 'object' && val !== null) {
    assign(val)
  } else {
    return undefined
  }

  if (bindings.modifiers.left) {
    newData.direction = 'left'
  } else if (bindings.modifiers.right) {
    newData.direction = 'right'
  } else if (bindings.modifiers.bottom) {
    newData.direction = 'bottom'
  } else if (bindings.modifiers.top) {
    newData.direction = 'top'
  }

  if (typeof document !== 'undefined' && document.documentElement.dir === 'rtl') {
    if (newData.direction === 'left') newData.direction = 'right'
    else if (newData.direction === 'right') newData.direction = 'left'
  }

  const rect = el.getBoundingClientRect()
  if (newData.direction === 'top') {
    newData.x = rect.x + rect.width / 2
    newData.y = rect.y
  } else if (newData.direction === 'bottom') {
    newData.x = rect.x + rect.width / 2
    newData.y = rect.y + rect.height
  } else if (newData.direction === 'right') {
    newData.x = rect.x + rect.width
    newData.y = rect.y + rect.height / 2
  } else {
    newData.x = rect.x
    newData.y = rect.y + rect.height / 2
  }

  return newData
}

function bind(el: AttachedEl, bindings: DirectiveBinding<any>) {
  el[BINDING_KEY] = bindings

  const onEnter = () => {
    if (blocked.value) return
    const currentBinding = el[BINDING_KEY]
    if (!currentBinding) return
    const data = buildData(el, currentBinding)
    if (!data) return

    removeFromStack(el)
    stack.value = [...stack.value, markRaw(data)]
    setValue(true)
  }
  const onLeave = () => {
    if (blocked.value) return
    removeFromStack(el)
    setValue(stack.value.length > 0)
  }
  const onClick = () => {
    if (blocked.value) return
    removeFromStack(el)
    setValue(stack.value.length > 0)
  }

  const onFocusEnter = (_e?: Event) => {
    if (localStorage.getItem('gamepad_focus_tooltips') === 'false') return
    onEnter()
  }

  el.addEventListener('mouseenter', onEnter)
  el.addEventListener('mouseleave', onLeave)
  el.addEventListener('focusin', onFocusEnter)
  el.addEventListener('focusout', onLeave)
  el.addEventListener('click', onClick)
  el[LISTENERS_KEY] = { onEnter, onLeave, onClick }
}

function unbind(el: AttachedEl) {
  const listeners = el[LISTENERS_KEY]
  if (listeners) {
    el.removeEventListener('mouseenter', listeners.onEnter)
    el.removeEventListener('mouseleave', listeners.onLeave)
    el.removeEventListener('focusin', listeners.onEnter)
    el.removeEventListener('focusout', listeners.onLeave)
    el.removeEventListener('click', listeners.onClick)
    delete el[LISTENERS_KEY]
  }
  delete el[BINDING_KEY]
  removeFromStack(el)
  setValue(stack.value.length > 0)
  if (el[ARIA_SCOPE_KEY]) {
    el[ARIA_SCOPE_KEY]!.stop()
    delete el[ARIA_SCOPE_KEY]
  }
  if (el[ARIA_OWNED_KEY]) {
    el.removeAttribute('aria-label')
    delete el[ARIA_OWNED_KEY]
  }
}

function applyAriaLabel(
  el: AttachedEl,
  bindings: DirectiveBinding<((v?: any) => VSharedTooltipParam) | VSharedTooltipParam | undefined>,
) {
  if (el.hasAttribute('aria-labelledby')) return
  if (el.hasAttribute('aria-label') && !el[ARIA_OWNED_KEY]) return

  let raw: VSharedTooltipParam | undefined
  try {
    const val = bindings.value
    if (typeof val === 'function') raw = val()
    else raw = val
  } catch {
    raw = undefined
  }
  if (raw === undefined || raw === null) return

  let text = ''
  if (typeof raw === 'string') {
    text = raw
  } else if (typeof raw === 'object') {
    if (raw.ariaLabel) text = raw.ariaLabel
    else if (raw.text) text = raw.text
    else if (raw.list && raw.list.length) text = raw.list.join(', ')
    else if (raw.items && raw.items.length) text = raw.items.map((i) => i.text).join(', ')
  }
  if (!text) return

  el.setAttribute('aria-label', text)
  el[ARIA_OWNED_KEY] = true
}

function scheduleAriaLabel(el: AttachedEl) {
  if (el[ARIA_SCOPE_KEY]) {
    el[ARIA_SCOPE_KEY]!.stop()
  }
  const scope = effectScope()
  scope.run(() => {
    watchEffect(() => {
      const bindings = el[BINDING_KEY]
      if (!bindings) return
      applyAriaLabel(el, bindings)
    })
  })
  el[ARIA_SCOPE_KEY] = scope
}

export const vSharedTooltip: Directive<HTMLElement, ((v?: any) => VSharedTooltipParam) | VSharedTooltipParam | undefined> = {
  mounted(el, bindings) {
    bind(el as AttachedEl, bindings)
    scheduleAriaLabel(el as AttachedEl)
  },
  updated(el, bindings) {
    ;(el as AttachedEl)[BINDING_KEY] = bindings
    scheduleAriaLabel(el as AttachedEl)
  },
  beforeUnmount(el) {
    unbind(el as AttachedEl)
  },
}

if (typeof window !== 'undefined') {
  setInterval(() => {
    if (stack.value.length === 0) return
    pruneTooltipStack()
    if (stack.value.length === 0) setValue(false)
  }, 5000)
}
