<template>
  <div ref="stage-ref" tabindex="-1" class="flex flex-col gap-1 bg-page bg-[radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] bg-size-[18px_18px] pt-2 pb-3 outline-none" @keydown="removeWithKey">
    <div class="flex items-center justify-end gap-0.5 px-3">
      <SFButton variant="ghost" size="sm" class="gap-1.5!" :disabled="!canMerge" @click="merge">
        <SFIcon name="object-group" />
        {{ localize('merge') }}
      </SFButton>
      <SFButton variant="ghost" size="sm" class="gap-1.5!" @click="split(selected, 'column')">
        <SFIcon name="grip-lines-vertical" />
        {{ localize('split_vertically') }}
      </SFButton>
      <SFButton variant="ghost" size="sm" class="gap-1.5!" @click="split(selected, 'row')">
        <SFIcon name="grip-lines" />
        {{ localize('split_horizontally') }}
      </SFButton>
    </div>
    <div ref="area-ref" class="flex min-h-45 min-w-0 items-center justify-center-safe overflow-hidden px-5 py-4 select-none" :class="panning ? 'cursor-grabbing' : 'cursor-grab'" @pointerdown="startPan" @wheel="zoomWithWheel">
      <div v-if="props.preview" class="relative w-max" :style="{ transform: `translate(${offset.x}px, ${offset.y}px)` }">
        <div ref="part-ref" class="pointer-events-none w-max border border-line" :style="{ zoom }" v-html="props.preview.html" />
        <SFButton
          v-for="slotArea in slotAreas"
          :key="slotArea.id"
          variant="ghost"
          class="absolute! min-h-0! rounded-xs! p-0! text-[10px]! font-normal! text-faint! italic"
          :class="isMarked(slotArea.id) ? 'border-blue-400! bg-blue-500/15!' : 'border-white/15! bg-transparent! hover:bg-white/5!'"
          :style="{ left: `${slotArea.left}px`, top: `${slotArea.top}px`, width: `${slotArea.width}px`, height: `${slotArea.height}px` }"
          :aria-label="localize('slot', { number: slotArea.number })"
          :aria-pressed="isMarked(slotArea.id)"
          data-stage-slot
          @click="select(slotArea.id, $event)"
          @contextmenu.prevent="openMenu(slotArea.id, $event)"
        >
          <span v-if="slotArea.empty">{{ localize('empty') }}</span>
        </SFButton>
        <InsertButton v-for="point in insertPoints" :key="point.side" class="absolute z-1 -translate-1/2" :style="{ left: `${point.left}px`, top: `${point.top}px` }" :label="localize(`add_${point.side}`)" square @click.stop="openAddMenu(point.side, $event)" />
      </div>
    </div>
    <div class="flex items-center justify-end gap-2 px-5">
      <div class="mr-auto -ml-2 flex items-center">
        <SFButton variant="ghost" size="sm" icon :aria-label="localize.global('general.zoom_out')" :title="localize.global('general.zoom_out')" @click="changeZoom(-ZOOM_STEP)">
          <SFIcon name="minus" />
        </SFButton>
        <SFButton variant="ghost" size="sm" class="min-w-13 px-1! font-normal! text-muted!" :aria-label="localize('zoom_reset')" :title="localize('zoom_reset')" @click="resetView">{{ Math.round(zoom * 100) }}%</SFButton>
        <SFButton variant="ghost" size="sm" icon :aria-label="localize.global('general.zoom_in')" :title="localize.global('general.zoom_in')" @click="changeZoom(ZOOM_STEP)">
          <SFIcon name="plus" />
        </SFButton>
      </div>
      <span class="text-[13px] text-muted">{{ localize('gap') }}</span>
      <NumberInput v-model="columnGap" class="w-24" icon="arrows-left-right" :label="localize('gap_columns')" />
      <NumberInput v-model="rowGap" class="w-24" icon="arrows-up-down" :label="localize('gap_rows')" />
    </div>
    <Teleport to="body">
      <SFDropdownMenu v-if="menu" :anchor="menu.anchor" :items="menuItems" float="right" position="bottom" @close="menu = null" />
    </Teleport>
  </div>
</template>

<script setup lang="ts" generic="TContent">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import { type DropdownItem } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { cloneData } from '@utils/utils'
import { renderLazyImages } from '~/playa/pictures'
import { addSlot, addSpanningSlot, addTrack, mergeSlots, removeSlot, splitSlot } from '~/xun/configuration/grid'
import type { Grid, GridAxis, GridSide } from '~/xun/configuration/types'
import InsertButton from '~/xun/editor/InsertButton.vue'
import NumberInput from '~/xun/editor/inputs/NumberInput.vue'
import type { GridPreview } from '~/xun/renderer/renderer'

defineOptions({
  name: 'GridEditor'
})

const props = defineProps<{
  /**
   * The grid as it is drawn, with an element marked data-slot for every slot
   */
  preview: GridPreview | undefined
  /**
   * Makes what a new slot holds
   */
  create: () => TContent
}>()

const grid = defineModel<Grid<TContent>>({ required: true })
const selected = defineModel<number>('selected', { required: true })

type SlotArea = {
  id: number
  number: number
  left: number
  top: number
  width: number
  height: number
  empty: boolean
}

type SlotMenu = {
  id: number
  /**
   * Side the menu adds on, null is the menu of the slot itself
   */
  side: GridSide | null
  anchor: Rectangle
}

const localize = useLocalize('grid_editor')

const stageElement = useTemplateRef('stage-ref')
const areaElement = useTemplateRef('area-ref')
const partElement = useTemplateRef('part-ref')

const slotAreas = shallowRef<SlotArea[]>([])
const marked = ref<number[]>([])
const menu = shallowRef<SlotMenu | null>(null)
const areaWidth = ref(0)

const chosenZoom = ref<number | null>(null)
const panning = ref(false)
const offset = ref({
  x: 0,
  y: 0
})

const MIN_ZOOM = 1.5
const MAX_ZOOM = 3
const ZOOM_STEP = 0.25

const AREA_PADDING = 20

const zoom = computed(() => {
  const width = props.preview?.width ?? 0
  const room = areaWidth.value - 2 * AREA_PADDING

  return chosenZoom.value ?? (width > 0 && room > 0 ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, room / width)) : 1)
})

const SIDES: GridSide[] = ['left', 'right', 'top', 'bottom']

const insertPoints = computed(() => {
  const slotArea = slotAreas.value.find((candidate) => candidate.id === selected.value)
  if (!slotArea) return []

  return SIDES.map((side) => {
    return {
      side,
      left: side === 'left' ? slotArea.left : side === 'right' ? slotArea.left + slotArea.width : slotArea.left + slotArea.width / 2,
      top: side === 'top' ? slotArea.top : side === 'bottom' ? slotArea.top + slotArea.height : slotArea.top + slotArea.height / 2
    }
  })
})

const canMerge = computed(() => marked.value.length > 1 && mergeSlots(cloneData(grid.value), marked.value) !== undefined)

const menuItems = computed((): DropdownItem[] => {
  const place = menu.value
  if (!place) return []

  const id = place.id
  const side = place.side

  if (side) {
    return [
      {
        label: localize('add_cell'),
        action: () => change((next) => addSlot(next, id, side, props.create))
      },
      {
        label: localize('add_line_like'),
        action: () => change((next) => addLineLike(next, id, side))
      },
      {
        label: localize('add_whole_line'),
        action: () => change((next) => addSpanningSlot(next, side, props.create))
      }
    ]
  }

  return [
    {
      label: localize('split_vertically'),
      image: 'grip-lines-vertical',
      action: () => split(id, 'column')
    },
    {
      label: localize('split_horizontally'),
      image: 'grip-lines',
      action: () => split(id, 'row')
    },
    {
      type: 'divider'
    },
    {
      label: localize('delete_slot'),
      image: 'trash',
      disabled: grid.value.slots.length <= 1,
      action: () => remove(id)
    }
  ]
})

const columnGap = computed({
  get: () => grid.value.columnGap,
  set: (value: number | null) => {
    grid.value = {
      ...grid.value,
      columnGap: value ?? 0
    }
  }
})

const rowGap = computed({
  get: () => grid.value.rowGap,
  set: (value: number | null) => {
    grid.value = {
      ...grid.value,
      rowGap: value ?? 0
    }
  }
})

const resizeObserver = new ResizeObserver(() => {
  areaWidth.value = areaElement.value?.clientWidth ?? 0

  void measure()
})

onMounted(() => {
  if (areaElement.value) {
    resizeObserver.observe(areaElement.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver.disconnect()
})

watch(
  () => [props.preview?.html, zoom.value],
  () => {
    void measure()
  },
  { immediate: true }
)

async function measure() {
  await nextTick()

  const part = partElement.value
  if (!part) return

  void renderLazyImages(part)

  const origin = part.getBoundingClientRect()
  const elements = Array.from(part.querySelectorAll<HTMLElement>('[data-slot]'))

  slotAreas.value = elements.map((element, index) => {
    const rect = element.getBoundingClientRect()

    return {
      id: Number(element.dataset.slot),
      number: index + 1,
      left: rect.left - origin.left,
      top: rect.top - origin.top,
      width: rect.width,
      height: rect.height,
      empty: element.textContent === '' && !element.querySelector('img')
    }
  })

  for (const image of part.querySelectorAll('img')) {
    if (!image.complete) {
      image.addEventListener('load', () => void measure(), { once: true })
    }
  }
}

function select(id: number, event: MouseEvent) {
  if (event.shiftKey && id !== selected.value) {
    marked.value = getRange(selected.value, id)
  } else {
    selected.value = id
    marked.value = []
  }

  stageElement.value?.focus()
}

function isMarked(id: number) {
  return marked.value.length > 0 ? marked.value.includes(id) : id === selected.value
}

function getRange(firstId: number, secondId: number) {
  const first = grid.value.slots.find((slot) => slot.id === firstId)
  const second = grid.value.slots.find((slot) => slot.id === secondId)
  if (!first || !second) return []

  const left = Math.min(first.column, second.column)
  const top = Math.min(first.row, second.row)
  const right = Math.max(first.column + first.columns, second.column + second.columns)
  const bottom = Math.max(first.row + first.rows, second.row + second.rows)

  return grid.value.slots.filter((slot) => slot.column < right && slot.column + slot.columns > left && slot.row < bottom && slot.row + slot.rows > top).map((slot) => slot.id)
}

function removeWithKey(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (event.key !== 'Delete' && event.key !== 'Backspace') return
  if (target.closest('input, textarea, [contenteditable]')) return

  event.preventDefault()
  event.stopPropagation()

  remove(selected.value)
}

function openMenu(id: number, event: MouseEvent) {
  menu.value = {
    id,
    side: null,
    anchor: {
      left: event.clientX,
      right: event.clientX,
      top: event.clientY,
      bottom: event.clientY
    }
  }
}

function openAddMenu(side: GridSide, event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()

  menu.value = {
    id: selected.value,
    side,
    anchor: {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom
    }
  }
}

function change(mutate: (next: Grid<TContent>) => unknown) {
  const next = cloneData(grid.value)

  mutate(next)

  grid.value = next
  marked.value = []
}

function addLineLike(next: Grid<TContent>, id: number, side: GridSide) {
  const slot = next.slots.find((candidate) => candidate.id === id)
  if (!slot) return

  const axis: GridAxis = side === 'left' || side === 'right' ? 'column' : 'row'
  const index = side === 'left' ? slot.column : side === 'right' ? slot.column + slot.columns : side === 'top' ? slot.row : slot.row + slot.rows

  addTrack(next, axis, index, props.create)
}

function split(id: number, axis: GridAxis) {
  change((next) => splitSlot(next, id, axis, props.create))
}

function merge() {
  const next = cloneData(grid.value)
  const kept = mergeSlots(next, marked.value)
  if (kept === undefined) return

  grid.value = next
  marked.value = []
  selected.value = kept
}

function changeZoom(change: number) {
  chosenZoom.value = Math.min(4, Math.max(0.5, Math.round((zoom.value + change) / ZOOM_STEP) * ZOOM_STEP))
}

function zoomWithWheel(event: WheelEvent) {
  if (!event.ctrlKey) return

  event.preventDefault()

  changeZoom(event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)
}

function resetView() {
  chosenZoom.value = null
  offset.value = {
    x: 0,
    y: 0
  }
}

function startPan(event: PointerEvent) {
  const button = (event.target as HTMLElement).closest('button')
  if (event.button !== 0 || (button && !button.hasAttribute('data-stage-slot'))) return

  const startX = event.clientX
  const startY = event.clientY
  const origin = offset.value

  const move = (moveEvent: PointerEvent) => {
    const x = moveEvent.clientX - startX
    const y = moveEvent.clientY - startY
    if (!panning.value && Math.hypot(x, y) < 4) return

    panning.value = true
    offset.value = {
      x: origin.x + x,
      y: origin.y + y
    }
  }

  window.addEventListener('pointermove', move)
  window.addEventListener(
    'pointerup',
    () => {
      window.removeEventListener('pointermove', move)

      if (!panning.value) return

      panning.value = false

      const swallow = (clickEvent: MouseEvent) => clickEvent.stopPropagation()

      window.addEventListener('click', swallow, { capture: true })
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }))
    },
    { once: true }
  )
}

function remove(id: number) {
  const next = cloneData(grid.value)

  const taker = removeSlot(next, id, props.create)

  if (id === selected.value && taker !== undefined) {
    selected.value = taker
  }

  grid.value = next
}
</script>
