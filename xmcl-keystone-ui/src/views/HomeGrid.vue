<template>
  <div ref="gridRoot" data-testid="home-grid" v-context-menu="getBackgroundMenu">
    <v-menu v-if="layout.length === 0">
      <template #activator="{ props }">
        <div class="flex min-h-40 items-center justify-center">
          <v-btn
            v-bind="props"
            variant="text"
            size="small"
            prepend-icon="visibility"
          >
            {{ t('instance.showHiddenCards') }}
          </v-btn>
        </div>
      </template>
      <v-list density="compact">
        <v-list-item
          v-for="card in hiddenCards"
          :key="card.id"
          :title="card.label"
          @click="restoreCard(card.id)"
        >
          <template #prepend>
            <v-icon>{{ cardIcon[card.type] || 'visibility' }}</v-icon>
          </template>
        </v-list-item>
      </v-list>
    </v-menu>
    <GridLayout
      v-else
      class="z-1"
      v-model:layout="layout"
      :is-draggable="true"
      :col-num="currentCols"
      :row-height="32"
      :is-resizable="true"
      :vertical-compact="true"
      :use-css-transforms="true"
      @layout-updated="onLayoutUpdated"
    >
      <GridItem
        v-for="item in layout"
        :key="item.i"
        :x="item.x"
        :y="item.y"
        :w="item.w"
        :h="item.h"
        :min-w="item.minW"
        :min-h="item.minH"
        :i="item.i"
        drag-allow-from=".v-card-title"
        drag-ignore-from=".no-drag"
        :class="{ 'screenshot-item': Number(item.i) === CardType.Screenshots }"
        v-context-menu="() => getCardMenu(item.i)"
        @container-resized="onResized"
        @resized="onResized"
      >
        <HomeModCard
          v-if="isType(item.i, CardType.Mod)"
          :row-count="modRowCount"
          :row="item.h - 4"
        />
        <HomeResourcePacksCard
          v-else-if="isType(item.i, CardType.ResourcePack)"
          :row-count="resourcePackRowCount"
          :row="item.h - 4"
        />
        <HomeShaderPackCard v-else-if="isType(item.i, CardType.ShaderPack)" />
        <HomeBlueprintCard v-else-if="isType(item.i, CardType.Blueprint)" />
        <HomeSavesCard
          v-else-if="isType(item.i, CardType.Save)"
          :row-count="saveRowCount"
          :row="item.h - 4"
        />
        <HomeScreenshotCard
          v-else-if="isType(item.i, CardType.Screenshots)"
          :height="screenshotHeight"
          :instance="instance"
          persistent
        />
        <HomeServerCard
          v-else-if="isType(item.i, CardType.Server)"
          :server-key="getParam(item.i)"
        />
        <HomeWorldCard
          v-else-if="isType(item.i, CardType.World)"
          :world="getParam(item.i)"
        />
      </GridItem>
    </GridLayout>
  </div>
</template>
<script lang="ts" setup>
import { ContextMenuItem } from '@/composables/contextMenu'
import {
  buildRestoreMenuItems,
  CardDescriptor,
  CardType,
  cardIcon,
  getParam,
  isType,
  updateInstanceState,
  useAllCards,
} from '@/composables/homeCards'
import { kInstance } from '@/composables/instance'
import { kUpstream } from '@/composables/instanceUpdate'
import { vContextMenu } from '@/directives/contextMenu'
import { injection } from '@/util/inject'
import { useLocalStorage, useResizeObserver } from '@vueuse/core'
import { useDebounceFn } from '@vueuse/core'
import { GridItem, GridLayout } from 'grid-layout-plus'
import HomeModCard from './HomeModCard.vue'
import HomeResourcePacksCard from './HomeResourcePacksCard.vue'
import HomeSavesCard from './HomeSavesCard.vue'
import HomeScreenshotCard from './HomeScreenshotCard.vue'
import HomeServerCard from './HomeServerCard.vue'
import HomeShaderPackCard from './HomeShaderPackCard.vue'
import HomeWorldCard from './HomeWorldCard.vue'
import HomeBlueprintCard from './HomeBlueprintCard.vue'

const { t } = useI18n()
const { instance, path: instancePath } = injection(kInstance)
const { allCards } = useAllCards()

provide(
  kUpstream,
  computed(() => ({
    upstream: instance.value.upstream,
    minecraft: instance.value.runtime.minecraft,
  })),
)

interface GridGeom {
  x: number
  y: number
  w: number
  h: number
  minW: number
  minH: number
}

interface GridItemType extends GridGeom {
  i: string
  maxW?: number
  maxH?: number
}

type Breakpoint = 'lg' | 'md' | 'sm' | 'xs'

interface CardMeta {
  hidden?: boolean
  layout?: Partial<Record<Breakpoint, Partial<GridGeom>>>
}

const cols = { lg: 12, md: 12, sm: 6, xs: 4 }

const breakpointWidths: Record<Breakpoint, number> = { lg: 1600, md: 1280, sm: 1024, xs: 0 }

const DEFAULTS: Record<Breakpoint, Partial<Record<CardType, GridGeom>>> = {
  lg: {
    [CardType.Mod]: { x: 0, y: 0, w: 3, h: 11, minW: 2, minH: 4 },
    [CardType.Save]: { x: 3, y: 0, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.ShaderPack]: { x: 6, y: 0, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.ResourcePack]: { x: 9, y: 0, w: 3, h: 11, minW: 2, minH: 4 },
    [CardType.Screenshots]: { x: 3, y: 5, w: 6, h: 6, minW: 3, minH: 4 },
    [CardType.Blueprint]: { x: 0, y: 11, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.Server]: { x: 3, y: 11, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.World]: { x: 6, y: 11, w: 3, h: 5, minW: 2, minH: 4 },
  },
  md: {
    [CardType.Mod]: { x: 0, y: 0, w: 3, h: 9, minW: 2, minH: 4 },
    [CardType.Save]: { x: 3, y: 0, w: 3, h: 4, minW: 2, minH: 4 },
    [CardType.ShaderPack]: { x: 6, y: 0, w: 3, h: 4, minW: 2, minH: 4 },
    [CardType.ResourcePack]: { x: 9, y: 0, w: 3, h: 9, minW: 2, minH: 4 },
    [CardType.Screenshots]: { x: 3, y: 4, w: 6, h: 5, minW: 3, minH: 4 },
    [CardType.Blueprint]: { x: 0, y: 9, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.Server]: { x: 3, y: 9, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.World]: { x: 6, y: 9, w: 3, h: 5, minW: 2, minH: 4 },
  },
  sm: {
    [CardType.Mod]: { x: 0, y: 0, w: 3, h: 8, minW: 2, minH: 4 },
    [CardType.ResourcePack]: { x: 3, y: 0, w: 3, h: 8, minW: 2, minH: 4 },
    [CardType.Save]: { x: 0, y: 8, w: 3, h: 4, minW: 2, minH: 4 },
    [CardType.ShaderPack]: { x: 3, y: 8, w: 3, h: 4, minW: 2, minH: 4 },
    [CardType.Screenshots]: { x: 0, y: 12, w: 6, h: 6, minW: 3, minH: 4 },
    [CardType.Blueprint]: { x: 0, y: 18, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.Server]: { x: 3, y: 18, w: 3, h: 5, minW: 2, minH: 4 },
    [CardType.World]: { x: 0, y: 23, w: 3, h: 5, minW: 2, minH: 4 },
  },
  xs: {
    [CardType.Mod]: { x: 0, y: 0, w: 2, h: 7, minW: 2, minH: 4 },
    [CardType.ResourcePack]: { x: 2, y: 0, w: 2, h: 7, minW: 2, minH: 4 },
    [CardType.Save]: { x: 0, y: 7, w: 2, h: 4, minW: 2, minH: 4 },
    [CardType.ShaderPack]: { x: 2, y: 7, w: 2, h: 4, minW: 2, minH: 4 },
    [CardType.Screenshots]: { x: 0, y: 11, w: 4, h: 5, minW: 2, minH: 4 },
    [CardType.Blueprint]: { x: 0, y: 16, w: 2, h: 5, minW: 2, minH: 4 },
    [CardType.Server]: { x: 2, y: 16, w: 2, h: 5, minW: 2, minH: 4 },
    [CardType.World]: { x: 0, y: 21, w: 2, h: 5, minW: 2, minH: 4 },
  },
}

const STORE_KEY = 'homeCardsState'
const cardStates = useLocalStorage<Record<string, Record<string, CardMeta>>>(STORE_KEY, {}, { deep: false, writeDefaults: false })
const cardState = computed(() => cardStates.value[instancePath.value] ?? {})

function setCardState(instance: string, state: Record<string, CardMeta>) {
  cardStates.value = updateInstanceState(cardStates.value, instance, () => state)
}

function getBreakpoint(width: number): Breakpoint {
  if (width >= breakpointWidths.lg) return 'lg'
  if (width >= breakpointWidths.md) return 'md'
  if (width >= breakpointWidths.sm) return 'sm'
  return 'xs'
}



const DEFAULT_HIDDEN_TYPES = new Set<CardType>([CardType.World, CardType.Server, CardType.Blueprint])

function isHidden(card: CardDescriptor): boolean {
  const meta = cardState.value[card.id]
  if (DEFAULT_HIDDEN_TYPES.has(card.type)) {
    return meta?.hidden !== false
  }
  return !!meta?.hidden
}

function buildLayout(bp: Breakpoint): GridItemType[] {
  const defs = DEFAULTS[bp] ?? DEFAULTS.xs
  const items: GridItemType[] = []
  const typeIndex: Record<number, number> = {}
  for (const card of allCards.value) {
    const def = defs[card.type]
    if (!def) continue
    if (isHidden(card)) continue
    const idx = typeIndex[card.type] ?? 0
    typeIndex[card.type] = idx + 1
    const ov = cardState.value[card.id]?.layout?.[bp] ?? {}
    items.push({
      i: card.id,
      x: ov.x ?? def.x,
      y: ov.y ?? def.y + idx * def.h,
      w: ov.w ?? def.w,
      h: ov.h ?? def.h,
      minW: def.minW,
      minH: def.minH,
    })
  }
  return items
}

const gridRoot = ref<HTMLElement>()
const currentBreakpoint = ref<Breakpoint>(getBreakpoint(window.innerWidth))
const layout = ref<GridItemType[]>(buildLayout(currentBreakpoint.value))

const currentCols = computed(() => cols[currentBreakpoint.value])

function applyBreakpoint(bp: Breakpoint) {
  if (bp === currentBreakpoint.value) return
  currentBreakpoint.value = bp
  layout.value = buildLayout(bp)
}

useResizeObserver(gridRoot, (entries) => {
  const width = entries[0]?.contentRect.width
  if (!width) return
  applyBreakpoint(getBreakpoint(width))
})

watch([instancePath, () => allCards.value.map((c) => c.id).join('|')], ([newPath], [oldPath]) => {
  if (oldPath && newPath !== oldPath) {
    writeLayout(oldPath, currentBreakpoint.value, layout.value)
  }
  layout.value = buildLayout(currentBreakpoint.value)
})

const containerWidths = reactive({
  [CardType.Mod]: 0,
  [CardType.ResourcePack]: 0,
  [CardType.Save]: 0,
  [CardType.ShaderPack]: 0,
} as Record<string, number>)

const screenshotHeight = ref(0)

function writeLayout(instance: string, bp: Breakpoint, items: GridItemType[]) {
  const nextState = { ...cardStates.value[instance] }
  for (const item of items) {
    const meta = nextState[item.i] ?? {}
    nextState[item.i] = {
      ...meta,
      layout: {
        ...meta.layout,
        [bp]: { x: item.x, y: item.y, w: item.w, h: item.h },
      },
    }
  }
  setCardState(instance, nextState)
}
const persist = useDebounceFn((instance: string, bp: Breakpoint, items: GridItemType[]) => {
  writeLayout(instance, bp, items)
}, 500)

function onLayoutUpdated() {
  persist(instancePath.value, currentBreakpoint.value, layout.value.map((item) => ({ ...item })))
}

onBeforeUnmount(() => {
  writeLayout(instancePath.value, currentBreakpoint.value, layout.value)
})

let screenshotItem = undefined as undefined | HTMLElement

const onResized = (i: string, newH: number, newW: number, newHPx: number, newWPx: number) => {
  containerWidths[i] = newWPx
  if (Number(i) === CardType.Screenshots) {
    if (!screenshotItem) {
      screenshotItem = document.getElementsByClassName('screenshot-item').item(0) as HTMLElement
    }
    if (screenshotItem) {
      nextTick().then(() => {
        const h = screenshotItem!.style.height
        screenshotHeight.value = Number(h.substring(0, h.length - 2))
      })
    } else {
      screenshotHeight.value = Number(newHPx)
    }
  }
  persist(instancePath.value, currentBreakpoint.value, layout.value.map((item) => ({ ...item })))
}

const getRowCount = (width: number) => (width ? Math.floor((width - 34) / 30) : 7)
const resourcePackRowCount = computed(() => getRowCount(containerWidths[CardType.ResourcePack]))
const modRowCount = computed(() => getRowCount(containerWidths[CardType.Mod]))
const saveRowCount = computed(() => getRowCount(containerWidths[CardType.Save]))

function hideCard(id: string) {
  setCardState(instancePath.value, {
    ...cardState.value,
    [id]: { ...cardState.value[id], hidden: true },
  })
  layout.value = buildLayout(currentBreakpoint.value)
}

function restoreCard(id: string) {
  setCardState(instancePath.value, {
    ...cardState.value,
    [id]: { ...cardState.value[id], hidden: false },
  })
  layout.value = buildLayout(currentBreakpoint.value)
}

const hiddenCards = computed(() => allCards.value.filter((c) => isHidden(c)))

function getRestoreMenuItems(): ContextMenuItem[] {
  return buildRestoreMenuItems(t, hiddenCards.value, restoreCard)
}

function getCardMenu(id: string): ContextMenuItem[] {
  return [
    {
      text: t('instance.hideCard'),
      icon: 'visibility_off',
      section: 'card',
      onClick: () => hideCard(id),
    },
    ...getRestoreMenuItems(),
  ]
}

function getBackgroundMenu(): ContextMenuItem[] {
  return getRestoreMenuItems()
}
</script>

<style scoped>
.vue-grid-layout {
  padding: 0 4px;
}

.vue-grid-placeholder {
  border-radius: 14px;
  border: 1px solid rgba(var(--v-theme-primary), 0.55);
  background: rgba(var(--v-theme-primary), 0.14);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.08),
    0 14px 40px rgba(var(--v-theme-primary), 0.18);
}
.vue-grid-item .resizing {
  opacity: 0.9;
}
.vue-draggable-handle {
  position: absolute;
  width: 20px;
  height: 20px;
  top: 0;
  left: 0;
  background: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'><circle cx='5' cy='5' r='5' fill='#FFFFFF'/></svg>")
    no-repeat;
  background-position: bottom right;
  padding: 0 8px 8px 0;
  background-repeat: no-repeat;
  background-origin: content-box;
  box-sizing: border-box;
  cursor: pointer;
}
</style>
<style>
.vgl-layout {
  --vgl-placeholder-bg: transparent;
  --vgl-placeholder-opacity: 100%;
  --vgl-item-dragging-opacity: 96%;
}

.vgl-layout .vgl-item--placeholder {
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid rgba(var(--v-theme-primary), 0.55);
  background:
    linear-gradient(135deg, rgba(var(--v-theme-primary), 0.18), rgba(var(--v-theme-primary), 0.08)),
    rgba(var(--v-theme-surface), 0.36);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.08),
    0 14px 40px rgba(var(--v-theme-primary), 0.18);
  backdrop-filter: blur(12px);
}

.vgl-layout .vgl-item--placeholder::after {
  content: '';
  position: absolute;
  inset: 8px;
  border-radius: 10px;
  border: 1px dashed rgba(var(--v-theme-primary), 0.5);
}

.vgl-layout .vgl-item--dragging {
  filter: drop-shadow(0 18px 36px rgba(0, 0, 0, 0.26));
}

.vgl-layout .vgl-item:not(.vgl-item--placeholder):not(.vgl-item--dragging) > .v-card  {
  border: var(--card-subsection-border);
  transition: border-color 0.5s ease;
}
/* ── Modern card hover ── */
.vgl-layout .vgl-item:hover:not(.vgl-item--placeholder):not(.vgl-item--dragging) > .v-card {
  border: 1px solid rgba(var(--v-theme-primary), 0.45) !important;
}

/* ── Resize handle — diagonal grip lines ── */
.vgl-layout {
  --vgl-resizer-size: 16px;
  --vgl-resizer-border-color: transparent;
  --vgl-resizer-border-width: 0px;
}

.vgl-layout .vgl-item__resizer {
  width: 16px;
  height: 16px;
  right: 2px;
  bottom: 2px;
  opacity: 0;
  transition: opacity 0.22s ease;
}

.vgl-layout .vgl-item:hover .vgl-item__resizer {
  opacity: 0.55;
}

.vgl-layout .vgl-item__resizer:hover {
  opacity: 1 !important;
}

.vgl-layout .vgl-item__resizer::before {
  all: unset;
  content: '';
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 10px;
  height: 10px;
  /* Three diagonal lines */
  background: linear-gradient(
    -45deg,
    transparent 0%,
    transparent 20%,
    rgba(var(--v-theme-on-surface), 0.5) 20%,
    rgba(var(--v-theme-on-surface), 0.5) 25%,
    transparent 25%,
    transparent 45%,
    rgba(var(--v-theme-on-surface), 0.5) 45%,
    rgba(var(--v-theme-on-surface), 0.5) 50%,
    transparent 50%,
    transparent 70%,
    rgba(var(--v-theme-on-surface), 0.5) 70%,
    rgba(var(--v-theme-on-surface), 0.5) 75%,
    transparent 75%
  );
}
</style>
