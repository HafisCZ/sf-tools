<template>
  <section class="flex flex-col gap-3" :aria-label="localize.global('general.time')">
    <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div class="flex items-center gap-1">
        <SFButton variant="ghost" icon class="-ml-2.5 size-9.5" :title="localize('time.previous')" :aria-label="localize('time.previous')" @click="period = getMovedPeriod(-shownLength)">
          <SFIcon name="chevron-left" />
        </SFButton>
        <SFButton variant="ghost" icon class="size-9.5" :title="localize('time.next')" :aria-label="localize('time.next')" :disabled="period.end >= today" @click="period = getMovedPeriod(shownLength)">
          <SFIcon name="chevron-right" />
        </SFButton>
        <div class="ml-2 font-bold whitespace-nowrap text-white" aria-live="polite">{{ formatPeriod(shownPeriod) }}</div>
      </div>
      <ul class="flex items-center gap-5 max-md:gap-4">
        <li v-for="lane in LANES" :key="lane.type" class="flex items-center gap-2">
          <span class="flex size-6 items-center justify-center rounded-[3px]" :class="lane.color">
            <img :src="lane.icon" alt="" class="size-5 object-contain" />
          </span>
          {{ localize(`${lane.type}.title`) }}
        </li>
      </ul>
    </div>
    <div ref="timeline-ref" class="relative touch-pan-y py-6 select-none" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="finishDrag" @pointercancel="cancelDrag">
      <div data-squares class="flex cursor-pointer">
        <div v-for="entry in days" :key="entry.day" class="group min-w-0 flex-1 border-l-2 border-page" :title="entry.title">
          <div class="flex flex-col gap-0.5 group-hover:bg-white/40" :class="{ 'opacity-45 group-hover:opacity-100': !isInPeriod(entry.day, shownPeriod) }">
            <div v-for="lane in LANES" :key="lane.type" class="aspect-square rounded-[2px]" :class="entry[lane.type] ? lane.color : lane.type === 'hellevator' && entry.event ? 'bg-accent/30' : 'bg-white/12'" />
          </div>
        </div>
      </div>
      <div class="pointer-events-none absolute inset-0 flex">
        <div v-for="entry in days" :key="entry.day" class="relative min-w-0 flex-1">
          <span v-if="entry.month" class="absolute top-0 left-0 leading-5 whitespace-nowrap text-body" :class="{ 'pl-2': entry.first }">{{ entry.month }}</span>
          <div v-if="entry.first" class="absolute top-0 bottom-5 left-0 w-px bg-white/60" />
          <div class="absolute top-[calc(100%-20px)] left-0 w-px" :class="entry.monday ? 'h-4 bg-white/60' : 'h-1.5 bg-white/35'" />
          <span v-if="entry.monday" class="absolute bottom-0.5 left-0 pl-1.5 leading-4 text-muted">{{ entry.monday }}</span>
        </div>
      </div>
      <div data-handle="move" class="absolute inset-y-5 rounded-md border-2 border-white" :class="draft ? 'cursor-grabbing' : 'cursor-grab'" :style="rangeStyle">
        <div
          v-for="edge in ['start', 'end'] as const"
          :key="edge"
          :data-handle="edge"
          role="slider"
          tabindex="0"
          class="group absolute inset-y-0 w-[calc(4px+min(5px,25%))] cursor-ew-resize outline-none pointer-coarse:w-[calc(16px+min(5px,25%))]"
          :class="edge === 'start' ? 'right-[calc(100%-min(5px,25%))]' : 'left-[calc(100%-min(5px,25%))]'"
          :aria-label="localize(`time.${edge}`)"
          :aria-valuemax="today"
          :aria-valuenow="shownPeriod[edge]"
          :aria-valuetext="formatDate(getDayDate(shownPeriod[edge]), true, false)"
          @keydown.left.prevent="period = getResizedPeriod(edge, period[edge] - 1)"
          @keydown.right.prevent="period = getResizedPeriod(edge, period[edge] + 1)"
        >
          <div class="absolute top-1/2 h-7 w-1.5 -translate-y-1/2 rounded-full bg-white group-hover:bg-accent group-focus-visible:bg-accent" :class="edge === 'start' ? 'right-[3px]' : 'left-[3px]'" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import { formatDate } from '@utils/formatting'
import { getDateLocale, useLocalize } from '@utils/localization'
import { clamp, countWhere, sequence } from '@utils/utils'
import { formatPeriod, getDayDate, getToday, isInPeriod, type GuildActivity, type Period } from './guild-activity'

defineOptions({
  name: 'Timeline'
})

const props = defineProps<{
  /**
   * Guild whose scans are on the timeline
   */
  guild: GuildActivity
}>()

const period = defineModel<Period>({ required: true })

type Drag = {
  handle: string | undefined
  x: number
  day: number
  start: number
  moved: boolean
}

const LANES = [
  { type: 'hellevator', icon: '/res/tools/hellevator.webp', color: 'bg-accent' },
  { type: 'battles', icon: '/res/tools/hell_raids.webp', color: 'bg-[#4c97d4]' }
] as const

const localize = useLocalize('guild_activity')

const timelineElement = useTemplateRef('timeline-ref')

const width = ref(window.innerWidth)

const resizeObserver = new ResizeObserver(() => {
  requestAnimationFrame(() => {
    width.value = timelineElement.value?.offsetWidth ?? width.value
  })
})

onMounted(() => {
  resizeObserver.observe(timelineElement.value!)
})

const today = getToday()

const length = computed(() => Math.max(21, Math.round(width.value / 24)))

const end = ref(today)

const start = computed(() => end.value - length.value + 1)

const draft = shallowRef<Period | null>(null)

const shownPeriod = computed(() => draft.value ?? period.value)

const shownLength = computed(() => shownPeriod.value.end - shownPeriod.value.start + 1)

watch(
  [period, length],
  () => {
    if (period.value.start < start.value || period.value.end > end.value) {
      end.value = Math.min(Math.max(Math.round((period.value.start + period.value.end + length.value) / 2), period.value.end + 2), today)
    }
  },
  { immediate: true }
)

const days = computed(() => {
  const monthFormat = new Intl.DateTimeFormat(getDateLocale(), { month: 'long', year: 'numeric' })
  const monthLength = Math.ceil((130 * length.value) / width.value)

  return sequence(length.value, start.value).map((day, index) => {
    const date = getDayDate(day)
    const first = date.getDate() === 1
    const hasMonth = (first || index === 0) && index + monthLength <= length.value && getDayDate(day + monthLength - 1).getMonth() === date.getMonth()
    const hellevator = props.guild.events.some((event) => isInPeriod(day, event) && (event.floors.has(day) || event.raids.has(day)))
    const battles = countWhere(props.guild.battles, (battle) => battle.day === day)

    return {
      day,
      first,
      month: hasMonth ? monthFormat.format(date) : undefined,
      monday: date.getDay() === 1 ? date.getDate() : undefined,
      title: [formatDate(date, true, false), ...(hellevator ? [localize('hellevator.title')] : []), ...(battles > 0 ? [`${localize('battles.title')}: ${battles}`] : [])].join('\n'),
      event: props.guild.events.some((event) => isInPeriod(day, event)),
      hellevator,
      battles
    }
  })
})

const rangeStyle = computed(() => {
  const from = clamp(shownPeriod.value.start - start.value, 0, length.value)
  const to = clamp(shownPeriod.value.end - start.value + 1, 0, length.value)

  return {
    left: `${(100 * from) / length.value}%`,
    width: `${(100 * (to - from)) / length.value}%`
  }
})

function getMovedPeriod(distance: number): Period {
  const days = Math.min(distance, today - period.value.end)

  return { start: period.value.start + days, end: period.value.end + days }
}

function getResizedPeriod(edge: 'start' | 'end', day: number): Period {
  return edge === 'start' ? { start: Math.min(day, period.value.end), end: period.value.end } : { start: period.value.start, end: clamp(day, period.value.start, today) }
}

let drag: Drag | undefined
let pointerX = 0
let scrollTimer: ReturnType<typeof setInterval> | undefined

function getPointerOffset(x: number) {
  return clamp(((x - timelineElement.value!.getBoundingClientRect().left) / width.value) * length.value, 0, length.value)
}

function getPointerDay(x: number) {
  return Math.min(start.value + Math.floor(getPointerOffset(x)), end.value)
}

function startDrag(event: PointerEvent) {
  const target = event.target as HTMLElement
  if (event.button !== 0 || drag || !target.closest('[data-handle], [data-squares]')) return

  timelineElement.value!.setPointerCapture(event.pointerId)

  pointerX = event.clientX
  drag = {
    handle: target.closest<HTMLElement>('[data-handle]')?.dataset.handle,
    x: pointerX,
    day: getPointerDay(pointerX),
    start: start.value,
    moved: false
  }
  scrollTimer = setInterval(scrollTimeline, 80)
}

function moveDrag(event: PointerEvent) {
  if (!drag) return

  pointerX = event.clientX
  drag.moved ||= Math.abs(pointerX - drag.x) >= 4

  updateDraft()
}

function updateDraft() {
  if (!drag?.moved) return

  if (drag.handle === 'move') {
    draft.value = getMovedPeriod(Math.round(((pointerX - drag.x) / width.value) * length.value) + start.value - drag.start)
  } else if (drag.handle === 'start') {
    draft.value = getResizedPeriod('start', start.value + Math.round(getPointerOffset(pointerX)))
  } else if (drag.handle === 'end') {
    draft.value = getResizedPeriod('end', start.value + Math.round(getPointerOffset(pointerX)) - 1)
  } else {
    const day = getPointerDay(pointerX)

    draft.value = { start: Math.min(drag.day, day), end: Math.max(drag.day, day) }
  }
}

function scrollTimeline() {
  if (!drag?.moved) return

  const rectangle = timelineElement.value!.getBoundingClientRect()
  const direction = pointerX < Math.min(drag.x, rectangle.left + 12) ? -1 : pointerX > Math.max(drag.x, rectangle.right - 12) ? 1 : 0

  if (direction !== 0) {
    end.value = Math.min(end.value + direction * Math.ceil(length.value / 50), today)
    updateDraft()
  }
}

function finishDrag() {
  if (!drag) return

  if (draft.value) {
    period.value = draft.value
  } else if (!drag.handle) {
    period.value = getMovedPeriod(drag.day - Math.round((period.value.start + period.value.end) / 2))
  }

  cancelDrag()
}

function cancelDrag() {
  clearInterval(scrollTimer)

  drag = undefined
  draft.value = null
}

onScopeDispose(() => {
  clearInterval(scrollTimer)
  resizeObserver.disconnect()
})
</script>
