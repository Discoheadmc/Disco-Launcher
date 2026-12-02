import { useGamepad as useBrowserGamepad, createGlobalState, useLocalStorage } from '@vueuse/core'
import { computed, isRef, onScopeDispose, ref, watch, type InjectionKey, type Ref } from 'vue'


export type GamepadType = 'xbox' | 'steamdeck' | 'ps5' | 'ps4' | 'ps3' | 'ps2'

export const GamepadButtonIndex = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  L1: 4,
  R1: 5,
  L2: 6,
  R2: 7,
  Select: 8,
  Start: 9,
  L3: 10,
  R3: 11,
  DpadUp: 12,
  DpadDown: 13,
  DpadLeft: 14,
  DpadRight: 15,
} as const

const PLAYSTATION_TYPES: GamepadType[] = ['ps5', 'ps4', 'ps3', 'ps2']

export function isPlayStationType(type: GamepadType) {
  return PLAYSTATION_TYPES.includes(type)
}

export function detectGamepadType(id: string): GamepadType {
  const s = id.toLowerCase()
  if (s.includes('steam deck') || s.includes('valve') || s.includes('neptune')) return 'steamdeck'
  if (s.includes('ps5') || s.includes('dualsense') || s.includes('054c:0ce6')) return 'ps5'
  if (s.includes('ps4') || s.includes('dualshock 4') || s.includes('054c:05c4') || s.includes('054c:09cc')) return 'ps4'
  if (s.includes('ps3') || s.includes('dualshock 3') || s.includes('sony playstation 3')) return 'ps3'
  if (s.includes('ps2') || s.includes('playstation 2') || s.includes('twin usb joystick')) return 'ps2'
  if (s.includes('sony') || s.includes('playstation') || s.includes('dualshock') || s.includes('wireless controller')) return 'ps5'
  return 'xbox'
}

export function cleanGamepadName(id: string): string {
  return id
    .replace(/\s*\(Vendor:.*?\)/i, '')
    .replace(/\s*\(Input:.*?\)/i, '')
    .replace(/\s*\(Standard\s*Gamepad\)/i, '')
    .trim()
}

export interface GamepadLabels {
  confirm: string
  cancel: string
  keyboard: string
  backspace: string
  bumpers: string
  triggers: string
  back: string
  menu: string
}

export function getGamepadLabels(type: GamepadType): GamepadLabels {
  switch (type) {
    case 'steamdeck':
      return { confirm: 'A', cancel: 'B', keyboard: 'Y', backspace: 'X', bumpers: 'L1/R1', triggers: 'L2/R2', back: 'View', menu: 'Menu' }
    case 'ps5':
      return { confirm: '✕', cancel: '◯', keyboard: '△', backspace: '▢', bumpers: 'L1/R1', triggers: 'L2/R2', back: 'Create', menu: 'Options' }
    case 'ps4':
      return { confirm: '✕', cancel: '◯', keyboard: '△', backspace: '▢', bumpers: 'L1/R1', triggers: 'L2/R2', back: 'Share', menu: 'Options' }
    case 'ps3':
    case 'ps2':
      return { confirm: '✕', cancel: '◯', keyboard: '△', backspace: '▢', bumpers: 'L1/R1', triggers: 'L2/R2', back: 'Select', menu: 'Start' }
    default:
      return { confirm: 'A', cancel: 'B', keyboard: 'Y', backspace: 'X', bumpers: 'LB/RB', triggers: 'LT/RT', back: 'Back', menu: '☰' }
  }
}

interface GamepadRumbleOptions {
  duration?: number
  strongMagnitude?: number
  weakMagnitude?: number
}

export function vibrateGamepad(options?: GamepadRumbleOptions) {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return
  const { duration = 200, strongMagnitude = 0.6, weakMagnitude = 0.35 } = options ?? {}
  for (const pad of navigator.getGamepads()) {
    if (!pad) continue
    const actuator = (pad as Gamepad & { vibrationActuator?: { playEffect?: (type: string, params: object) => Promise<unknown> } }).vibrationActuator
    if (actuator && typeof actuator.playEffect === 'function') {
      actuator.playEffect('dual-rumble', { duration, strongMagnitude, weakMagnitude }).catch(() => { })
      return
    }
    const legacy = (pad as Gamepad & { hapticActuators?: Array<{ pulse?: (value: number, duration: number) => Promise<unknown> }> }).hapticActuators
    if (legacy && legacy[0] && typeof legacy[0].pulse === 'function') {
      legacy[0].pulse(Math.max(strongMagnitude, weakMagnitude), duration).catch(() => { })
      return
    }
  }
}

const useSharedGamepads = createGlobalState(() => useBrowserGamepad())

function pickGamepad(pads: readonly Gamepad[]): Gamepad | undefined {
  return pads.find((g) => g.mapping === 'standard') ?? pads[0]
}


export type GamepadFaceButton = 'X' | 'Y'

type Gettable<T> = T | Ref<T> | (() => T)
function toGetter<T>(v: Gettable<T>): () => T {
  if (isRef(v)) return () => v.value
  if (typeof v === 'function') return v as () => T
  return () => v
}

interface GamepadActionRegistration {
  id: number
  button: GamepadFaceButton
  label: () => string
  disabled: () => boolean
  handler: () => void
  priority: number
}

const gamepadActions: GamepadActionRegistration[] = []
let gamepadActionSeq = 0

function topGamepadAction(button: GamepadFaceButton): GamepadActionRegistration | undefined {
  let best: GamepadActionRegistration | undefined
  for (const a of gamepadActions) {
    if (a.button !== button || a.disabled()) continue
    if (!best || a.priority > best.priority || (a.priority === best.priority && a.id > best.id)) {
      best = a
    }
  }
  return best
}

export interface GamepadActionOptions {
  label: Gettable<string>
  handler: () => void
  disabled?: Gettable<boolean>
  priority?: number
}

export function useGamepadAction(button: GamepadFaceButton, options: GamepadActionOptions) {
  const id = ++gamepadActionSeq
  const registration: GamepadActionRegistration = {
    id,
    button,
    label: toGetter(options.label),
    disabled: options.disabled !== undefined ? toGetter(options.disabled) : () => false,
    handler: options.handler,
    priority: options.priority ?? 0,
  }
  gamepadActions.push(registration)
  const unregister = () => {
    const i = gamepadActions.findIndex((a) => a.id === id)
    if (i >= 0) gamepadActions.splice(i, 1)
  }
  onScopeDispose(unregister)
  return { unregister }
}


interface GamepadInnerNavRegistration {
  id: number
  handler: (direction: 'prev' | 'next') => void
  disabled: () => boolean
  priority: number
}

const gamepadInnerNavs: GamepadInnerNavRegistration[] = []
let gamepadInnerNavSeq = 0

function topGamepadInnerNav(): GamepadInnerNavRegistration | undefined {
  let best: GamepadInnerNavRegistration | undefined
  for (const a of gamepadInnerNavs) {
    if (a.disabled()) continue
    if (!best || a.priority > best.priority || (a.priority === best.priority && a.id > best.id)) {
      best = a
    }
  }
  return best
}

export interface GamepadInnerNavOptions {
  handler: (direction: 'prev' | 'next') => void
  disabled?: Gettable<boolean>
  priority?: number
}

export function useGamepadInnerNav(options: GamepadInnerNavOptions) {
  const id = ++gamepadInnerNavSeq
  const registration: GamepadInnerNavRegistration = {
    id,
    handler: options.handler,
    disabled: options.disabled !== undefined ? toGetter(options.disabled) : () => false,
    priority: options.priority ?? 0,
  }
  gamepadInnerNavs.push(registration)
  const unregister = () => {
    const i = gamepadInnerNavs.findIndex((a) => a.id === id)
    if (i >= 0) gamepadInnerNavs.splice(i, 1)
  }
  onScopeDispose(unregister)
  return { unregister }
}


const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"]), .v-list-item, .v-tab, .v-card--link, [role="button"], .cursor-pointer, .v-field, .v-selection-control, .v-switch, [data-gamepad-focusable]'

function isElementVisible(el: HTMLElement): boolean {
  if (typeof el.checkVisibility === 'function') {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
  } else {
    const style = window.getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false
  }
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

function resolveNavigationRoot(explicit?: HTMLElement | null): Document | HTMLElement {
  if (explicit) return explicit

  const overlays = Array.from(document.querySelectorAll<HTMLElement>('.v-overlay__content, .v-dialog'))
  const visibleOverlays = overlays.filter((el) => {
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return false
    const style = window.getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    return el.querySelectorAll(FOCUSABLE_SELECTOR).length > 0
  })

  if (visibleOverlays.length > 0) return visibleOverlays[visibleOverlays.length - 1]
  return document
}

export function getFocusableElements(explicitRoot?: HTMLElement | null): HTMLElement[] {
  const root = resolveNavigationRoot(explicitRoot)
  const elements = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
  return elements.filter((el) => {
    if (el.closest('[data-gamepad-skip]')) return false
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.closest('.v-field')) return false
    if (el.classList.contains('v-field') && el.classList.contains('v-field--disabled')) return false
    if (!isElementVisible(el)) return false
    if (el.tabIndex === undefined || el.tabIndex < 0) el.tabIndex = 0
    return true
  })
}

function resolveDirectionalOverride(
  current: HTMLElement,
  direction: 'up' | 'down' | 'left' | 'right',
): HTMLElement | 'blocked' | null {
  const value = current.getAttribute(`data-gamepad-${direction}`)
  if (value === null) return null
  if (value === '' || value === 'trap' || value === 'none') return 'blocked'
  try {
    const target = document.querySelector<HTMLElement>(value)
    if (target && isElementVisible(target)) {
      if (target.tabIndex < 0) target.tabIndex = 0
      return target
    }
  } catch {
    // Invalid selector -> fall through to the scorer.
  }
  return null
}

function rangeGap(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  if (aEnd < bStart) return bStart - aEnd
  if (bEnd < aStart) return aStart - bEnd
  return 0
}

const CROSS_AXIS_WEIGHT = 3
const OVERLAP_PENALTY = 3

function pickBestCandidate(
  current: HTMLElement,
  elements: HTMLElement[],
  direction: 'up' | 'down' | 'left' | 'right',
): HTMLElement | null {
  const cur = current.getBoundingClientRect()
  const curCenter = { x: cur.left + cur.width / 2, y: cur.top + cur.height / 2 }

  let bestCandidate: HTMLElement | null = null
  let minScore = Infinity

  for (const el of elements) {
    if (el === current) continue
    if (el.inert) continue
    const rect = el.getBoundingClientRect()
    const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    const dx = center.x - curCenter.x
    const dy = center.y - curCenter.y

    if (direction === 'up' && dy >= -1) continue
    if (direction === 'down' && dy <= 1) continue
    if (direction === 'left' && dx >= -1) continue
    if (direction === 'right' && dx <= 1) continue

    let lead: number
    let crossGap: number
    if (direction === 'down') {
      lead = rect.top - cur.bottom
      crossGap = rangeGap(cur.left, cur.right, rect.left, rect.right)
    } else if (direction === 'up') {
      lead = cur.top - rect.bottom
      crossGap = rangeGap(cur.left, cur.right, rect.left, rect.right)
    } else if (direction === 'right') {
      lead = rect.left - cur.right
      crossGap = rangeGap(cur.top, cur.bottom, rect.top, rect.bottom)
    } else {
      lead = cur.left - rect.right
      crossGap = rangeGap(cur.top, cur.bottom, rect.top, rect.bottom)
    }

    const primary = lead >= 0 ? lead : -lead * OVERLAP_PENALTY
    const score = primary + crossGap * CROSS_AXIS_WEIGHT

    if (score < minScore) {
      minScore = score
      bestCandidate = el
    }
  }

  return bestCandidate
}

function focusElement(el: HTMLElement) {
  el.focus()
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

export function moveFocus(direction: 'up' | 'down' | 'left' | 'right', explicitRoot?: HTMLElement | null) {
  const elements = getFocusableElements(explicitRoot)
  if (elements.length === 0) return

  const current = document.activeElement as HTMLElement
  if (!current || !elements.includes(current)) {
    elements[0].focus()
    return
  }

  const override = resolveDirectionalOverride(current, direction)
  if (override === 'blocked') return
  if (override) {
    focusElement(override)
    return
  }

  const section = current.closest<HTMLElement>('[data-gamepad-section]')
  if (section) {
    const inSection = elements.filter((el) => section.contains(el))
    const best = pickBestCandidate(current, inSection, direction)
    if (best) {
      focusElement(best)
      return
    }
    const sectionOverride = resolveDirectionalOverride(section, direction)
    if (sectionOverride === 'blocked') return
    if (sectionOverride) {
      focusElement(sectionOverride)
      return
    }
    // No in-section candidate and no declared neighbour -> fall through to the
    // global scorer so the user can still leave the section by geometry.
  }

  if (direction === 'up' || direction === 'down') {
    const scrollContainer = getNearestScrollContainer(current)
    if (scrollContainer) {
      const inContainer = elements.filter((el) => scrollContainer.contains(el))
      const best = pickBestCandidate(current, inContainer, direction)
      if (best) {
        focusElement(best)
        return
      }
    }
  }

  const target = pickBestCandidate(current, elements, direction) ?? (() => {
    const index = elements.indexOf(current)
    if (direction === 'down' || direction === 'right') return elements[(index + 1) % elements.length]
    return elements[(index - 1 + elements.length) % elements.length]
  })()

  focusElement(target)
}

function getNearestScrollContainer(el: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = el.parentElement
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.scrollHeight > node.clientHeight) {
      const overflowY = window.getComputedStyle(node).overflowY
      if (overflowY === 'auto' || overflowY === 'scroll') return node
    }
    node = node.parentElement
  }
  return null
}

function scrollFromNode(start: HTMLElement | null, delta: number): boolean {
  const downward = delta > 0
  let node: HTMLElement | null = start
  let best: HTMLElement | null = null
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.scrollHeight > node.clientHeight + 1) {
      const overflowY = window.getComputedStyle(node).overflowY
      if (overflowY === 'auto' || overflowY === 'scroll') {
        const hasRoom = downward
          ? node.scrollHeight - node.clientHeight - node.scrollTop > 1
          : node.scrollTop > 1
        if (hasRoom && (!best || node.clientHeight > best.clientHeight)) {
          best = node
        }
      }
    }
    node = node.parentElement
  }
  if (best) {
    best.scrollBy({ top: delta, behavior: 'instant' })
    return true
  }
  return false
}

function scrollFocusedRegion(delta: number) {
  if (scrollFromNode(document.activeElement as HTMLElement | null, delta)) return

  const mid = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2) as HTMLElement | null
  if (mid && scrollFromNode(mid, delta)) return

  const main = document.querySelector<HTMLElement>('main')
  const fallback = main && main.scrollHeight > main.clientHeight
    ? main
    : (document.scrollingElement as HTMLElement | null)
  if (fallback) fallback.scrollBy({ top: delta, behavior: 'instant' })
}


const COOLDOWN_MS = 200
const SCROLL_SPEED = 12

export interface GamepadActions {
  navigateTab(direction: 'prev' | 'next'): void
  openTasks(): void
  quickAction(): void
  back(): void
}

export interface GamepadContext {
  onConfirm?: () => void
  onCancel?: () => void
  onMenu?: () => void
  onNavigate?: (direction: 'up' | 'down' | 'left' | 'right') => void
  root?: () => HTMLElement | null
}

export interface UseGamepadOptions {
  actions: GamepadActions
  onEnablePrompt: () => void
}

const useGamepadCore = createGlobalState(() => {
  const { gamepads, onConnected, onDisconnected, pause } = useSharedGamepads()

  const enabled = useLocalStorage('gamepad_enabled', true)
  const autoEnable = useLocalStorage('gamepad_auto_enable', true)
  const autoOpenKeyboard = useLocalStorage('gamepad_auto_open_keyboard', true)
  const focusTooltips = useLocalStorage('gamepad_focus_tooltips', true)
  const disableModPrompt = useLocalStorage('gamepad_disable_mod_prompt', false)
  const setEnabled = (value: boolean) => {
    enabled.value = value
  }

  const preferredIndex = ref<number | null>(null)
  const activeGamepad = computed<Gamepad | undefined>(() => {
    const pads = gamepads.value
    if (preferredIndex.value !== null) {
      const found = pads.find((g) => g.index === preferredIndex.value)
      if (found) return found
    }
    return pickGamepad(pads)
  })

  const connected = computed(() => !!activeGamepad.value)
  watch(connected, (conn) => {
    if (conn && autoEnable.value && !enabled.value) {
      enabled.value = true
    }
  }, { immediate: true })
  const type = computed<GamepadType>(() => (activeGamepad.value ? detectGamepadType(activeGamepad.value.id) : 'xbox'))
  const name = computed(() => (activeGamepad.value ? cleanGamepadName(activeGamepad.value.id) : ''))
  const isActive = computed(() => enabled.value && connected.value)
  const labels = computed(() => getGamepadLabels(type.value))
  const buttonA = computed(() => labels.value.confirm)
  const buttonB = computed(() => labels.value.cancel)
  const buttonX = computed(() => labels.value.backspace)
  const buttonY = computed(() => labels.value.keyboard)
  const isPlayStation = computed(() => isPlayStationType(type.value))

  const promptDismissed = ref(false)
  const dismissPrompt = () => {
    promptDismissed.value = true
  }

  let actions: GamepadActions | null = null
  let onEnablePrompt: (() => void) | null = null
  const boot = (options: UseGamepadOptions) => {
    actions = options.actions
    onEnablePrompt = options.onEnablePrompt
  }

  const contexts = new Map<string, GamepadContext>()
  const contextOrder: string[] = []
  const registerContext = (id: string, ctx: GamepadContext) => {
    contexts.set(id, ctx)
    if (!contextOrder.includes(id)) contextOrder.push(id)
  }
  const unregisterContext = (id: string) => {
    contexts.delete(id)
    const i = contextOrder.indexOf(id)
    if (i >= 0) contextOrder.splice(i, 1)
  }
  const activeContext = (): GamepadContext | null => {
    for (let i = contextOrder.length - 1; i >= 0; i--) {
      const ctx = contexts.get(contextOrder[i])
      if (ctx) return ctx
    }
    return null
  }

  let prevButtons: boolean[] = []
  let lastInputTime = 0

  let prevOverlayCount = 0
  let lastOutsideFocus: HTMLElement | null = null
  let lastOverlayCheck = 0
  const focusStack: (HTMLElement | null)[] = []

  const countOpenOverlays = () =>
    document.querySelectorAll('.v-overlay--active.v-dialog, .v-dialog--active').length

  const isInsideOverlay = (el: Element | null) =>
    !!el && !!el.closest('.v-overlay__content, .v-dialog')

  function trackFocusRestore(now: number) {
    if (now - lastOverlayCheck < 80) return
    lastOverlayCheck = now
    const overlayCount = countOpenOverlays()
    if (overlayCount > prevOverlayCount) {
      focusStack.push(lastOutsideFocus)
    } else if (overlayCount < prevOverlayCount) {
      const target = focusStack.pop()
      if (target && document.contains(target)) {
        requestAnimationFrame(() => target.focus())
      }
    }
    prevOverlayCount = overlayCount

    if (overlayCount === 0) {
      const active = document.activeElement as HTMLElement | null
      if (active && active !== document.body && !isInsideOverlay(active)) {
        lastOutsideFocus = active
      }
    }
  }

  function updatePreferred() {
    for (const gp of gamepads.value) {
      const anyButton = gp.buttons.some((b) => b.pressed)
      const anyAxis = gp.axes.some((a) => Math.abs(a) > 0.5)
      if (anyButton || anyAxis) preferredIndex.value = gp.index
    }
  }

  function pressed(buttons: readonly GamepadButton[], index: number) {
    return buttons[index] && buttons[index].pressed
  }

  function isTextEntryFocused() {
    const active = document.activeElement
    if (active instanceof HTMLTextAreaElement) return true
    if (active instanceof HTMLInputElement) {
      return !['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'].includes(active.type)
    }
    return active instanceof HTMLElement && (active.isContentEditable || active.getAttribute('role') === 'textbox')
  }

  function syncPreviousButtons(buttons: readonly GamepadButton[]) {
    prevButtons = buttons.map((button) => button.pressed)
  }

  function justPressed(buttons: readonly GamepadButton[], index: number) {
    return !!(buttons[index] && buttons[index].pressed) && !prevButtons[index]
  }

  function activateFocused() {
    const current = document.activeElement as HTMLElement
    if (current && current !== document.body) {
      current.click()
      if (
        current.tagName === 'INPUT' ||
        current.tagName === 'TEXTAREA' ||
        current.tagName === 'SELECT' ||
        current.classList.contains('v-field') ||
        current.closest('.v-input') ||
        current.closest('.v-select') ||
        current.closest('.v-combobox')
      ) {
        const enterDown = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
        const enterUp = new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
        current.dispatchEvent(enterDown)
        current.dispatchEvent(enterUp)
        const field = current.closest('.v-field') as HTMLElement
        if (field && field !== current) field.click()

        const input = current.tagName === 'INPUT' || current.tagName === 'TEXTAREA'
          ? (current as HTMLInputElement)
          : current.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')
        if (input) {
          input.focus()
          input.select?.()
          if (autoOpenKeyboard.value) {
            try {
              window.open('steam://open/keyboard', 'browser')
            } catch {}
          }
        }
      }
    }
  }

  function handleMainView(buttons: readonly GamepadButton[], axes: readonly number[], now: number) {
    if (justPressed(buttons, GamepadButtonIndex.A)) activateFocused()

    if (justPressed(buttons, GamepadButtonIndex.X)) topGamepadAction('X')?.handler()
    if (justPressed(buttons, GamepadButtonIndex.Y)) topGamepadAction('Y')?.handler()

    if (justPressed(buttons, GamepadButtonIndex.B)) {
      const activeDialog = document.querySelector('.v-dialog')
      if (activeDialog) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      } else {
        actions!.back()
      }
    }

    if (justPressed(buttons, GamepadButtonIndex.L1)) actions!.navigateTab('prev')
    if (justPressed(buttons, GamepadButtonIndex.R1)) actions!.navigateTab('next')

    if (justPressed(buttons, GamepadButtonIndex.L2)) topGamepadInnerNav()?.handler('prev')
    if (justPressed(buttons, GamepadButtonIndex.R2)) topGamepadInnerNav()?.handler('next')

    if (justPressed(buttons, GamepadButtonIndex.Start)) actions!.quickAction()
    if (justPressed(buttons, GamepadButtonIndex.Select)) actions!.openTasks()

    const stickX = axes[0] ?? 0
    const stickY = axes[1] ?? 0
    let dir: 'up' | 'down' | 'left' | 'right' | null = null
    if (pressed(buttons, GamepadButtonIndex.DpadUp) || stickY < -0.5) dir = 'up'
    else if (pressed(buttons, GamepadButtonIndex.DpadDown) || stickY > 0.5) dir = 'down'
    else if (pressed(buttons, GamepadButtonIndex.DpadLeft) || stickX < -0.5) dir = 'left'
    else if (pressed(buttons, GamepadButtonIndex.DpadRight) || stickX > 0.5) dir = 'right'

    if (dir && now - lastInputTime > COOLDOWN_MS) {
      moveFocus(dir)
      lastInputTime = now
    }

    const rStickY = axes[3] ?? 0
    if (Math.abs(rStickY) > 0.2) {
      scrollFocusedRegion(rStickY * SCROLL_SPEED)
    }
  }

  function handleContext(ctx: GamepadContext, buttons: readonly GamepadButton[], axes: readonly number[], now: number) {
    if (justPressed(buttons, GamepadButtonIndex.A)) {
      ctx.onConfirm?.()
      return
    }
    if (justPressed(buttons, GamepadButtonIndex.B)) {
      ctx.onCancel?.()
      return
    }
    if (justPressed(buttons, GamepadButtonIndex.Start) && ctx.onMenu) {
      ctx.onMenu()
      return
    }
    const stickX = axes[0] ?? 0
    const stickY = axes[1] ?? 0
    let dir: 'up' | 'down' | 'left' | 'right' | null = null
    if (pressed(buttons, GamepadButtonIndex.DpadUp) || stickY < -0.5) dir = 'up'
    else if (pressed(buttons, GamepadButtonIndex.DpadDown) || stickY > 0.5) dir = 'down'
    else if (pressed(buttons, GamepadButtonIndex.DpadLeft) || stickX < -0.5) dir = 'left'
    else if (pressed(buttons, GamepadButtonIndex.DpadRight) || stickX > 0.5) dir = 'right'
    if (dir && now - lastInputTime > COOLDOWN_MS) {
      if (ctx.onNavigate) ctx.onNavigate(dir)
      else moveFocus(dir, ctx.root?.() ?? null)
      lastInputTime = now
    }
  }

  function processFrame() {
    const now = performance.now()
    trackFocusRestore(now)

    updatePreferred()
    const active = activeGamepad.value
    if (!active) {
      prevButtons = []
      return
    }

    const buttons = active.buttons
    const axes = active.axes
    if (prevButtons.length === 0) prevButtons = new Array(buttons.length).fill(false)

    if (isTextEntryFocused()) {
      syncPreviousButtons(buttons)
      return
    }

    if (!enabled.value && !promptDismissed.value && onEnablePrompt) {
      if (buttons.some((button) => button.pressed)) onEnablePrompt()
    }

    const ctx = activeContext()
    if (ctx) {
      handleContext(ctx, buttons, axes, now)
    } else if (enabled.value && actions) {
      handleMainView(buttons, axes, now)
    }

    syncPreviousButtons(buttons)
  }

  watch(() => pickGamepad(gamepads.value), processFrame, { flush: 'sync' })

  onConnected(() => {
    promptDismissed.value = false
  })
  onDisconnected((index) => {
    if (preferredIndex.value === index) preferredIndex.value = null
    prevButtons = []
    if (gamepads.value.length === 0) pause()
  })

  return {
    isActive,
    enabled,
    autoEnable,
    autoOpenKeyboard,
    focusTooltips,
    disableModPrompt,
    connected,
    type,
    name,
    labels,
    buttonA,
    buttonB,
    buttonX,
    buttonY,
    isPlayStation,
    promptDismissed,
    setEnabled,
    dismissPrompt,
    registerContext,
    unregisterContext,
    boot,
  }
})

export function useGamepad(options?: UseGamepadOptions) {
  const core = useGamepadCore()
  if (options) core.boot(options)
  return core
}

export type UseGamepadReturn = ReturnType<typeof useGamepad>
export type GamepadEnabledRef = Ref<boolean>

export const kGamepad: InjectionKey<UseGamepadReturn> = Symbol('Gamepad')
