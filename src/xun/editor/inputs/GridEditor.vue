<template>
  <div ref="stage-ref" tabindex="-1" class="flex flex-col gap-1 bg-page bg-[radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] bg-size-[18px_18px] pt-2 pb-3 outline-none" @keydown="removeWithKey">
    <div ref="area-ref" class="flex min-w-0 justify-center-safe overflow-x-auto px-5 py-4">
      <div v-if="props.preview" class="relative w-max">
        <div ref="part-ref" class="pointer-events-none w-max border border-line" :style="{ zoom }" v-html="props.preview.html" />
        <SFButton
          v-for="box in boxes"
          :key="box.id"
          variant="ghost"
          class="absolute! min-h-0! rounded-xs! p-0! text-[10px]! font-normal! text-faint! italic"
          :class="box.id === selected ? 'border-blue-400! bg-blue-500/15!' : 'border-white/15! bg-transparent! hover:bg-white/5!'"
          :style="{ left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` }"
          :aria-label="localize('slot', { number: box.number })"
          :aria-pressed="box.id === selected"
          @click="select(box.id)"
          @contextmenu.prevent="openMenu(box.id, $event)"
        >
          <span v-if="box.empty">{{ localize('empty') }}</span>
        </SFButton>
      </div>
    </div>
    <div class="flex items-center justify-end gap-2 px-5">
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
import { type DropdownItem } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { cloneData } from '@utils/utils'
import { addSlot, removeSlot } from '~/xun/configuration/grid'
import type { Grid, GridSide } from '~/xun/configuration/types'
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

type SlotBox = {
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
  anchor: Rectangle
}

const localize = useLocalize('grid_editor')

const stageElement = useTemplateRef('stage-ref')
const areaElement = useTemplateRef('area-ref')
const partElement = useTemplateRef('part-ref')

const boxes = shallowRef<SlotBox[]>([])
const menu = shallowRef<SlotMenu | null>(null)
const areaWidth = ref(0)

const MIN_ZOOM = 1.25
const MAX_ZOOM = 2

const AREA_PADDING = 20

const zoom = computed(() => {
  const width = props.preview?.width ?? 0
  const room = areaWidth.value - 2 * AREA_PADDING

  return width > 0 && room > 0 ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, room / width)) : 1
})

const SIDES: GridSide[] = ['left', 'right', 'top', 'bottom']

const menuItems = computed((): DropdownItem[] => [
  ...SIDES.map((side) => ({
    label: localize(`add_${side}`),
    image: `arrow-${side === 'top' ? 'up' : side === 'bottom' ? 'down' : side}` as const,
    action: () => add(side)
  })),
  { type: 'divider' },
  {
    label: localize('delete_slot'),
    image: 'trash',
    disabled: grid.value.slots.length <= 1,
    action: () => {
      if (menu.value) {
        remove(menu.value.id)
      }
    }
  }
])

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

  const origin = part.getBoundingClientRect()
  const elements = Array.from(part.querySelectorAll<HTMLElement>('[data-slot]'))

  boxes.value = elements.map((element, index) => {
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

function select(id: number) {
  selected.value = id

  stageElement.value?.focus()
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
  selected.value = id
  menu.value = {
    id,
    anchor: {
      left: event.clientX,
      right: event.clientX,
      top: event.clientY,
      bottom: event.clientY
    }
  }
}

function add(side: GridSide) {
  const id = menu.value?.id
  if (id === undefined) return

  const next = cloneData(grid.value)

  selected.value = addSlot(next, id, side, props.create) ?? selected.value
  grid.value = next
}

function remove(id: number) {
  const next = cloneData(grid.value)

  selected.value = removeSlot(next, id, props.create) ?? selected.value
  grid.value = next
}
</script>
