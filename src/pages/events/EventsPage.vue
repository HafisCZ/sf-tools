<template>
  <Page width="80vw">
    <div ref="scroller-ref" class="overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent max-md:-mx-4 md:max-h-[calc(100dvh-134px)]" tabindex="0" role="region" :aria-label="localize.global('index.events.title')">
      <div class="relative w-max cursor-grab select-none active:cursor-grabbing" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="dragging = false" @pointercancel="dragging = false">
        <div class="sticky top-0 z-1 bg-page">
          <div class="flex h-8">
            <div v-for="month in months" :key="month.key" :style="{ width: `${month.days * DAY_WIDTH}px` }">
              <div class="sticky left-0 w-max px-1 text-[17px] leading-6 font-bold text-white first-letter:uppercase">{{ month.title }}</div>
            </div>
          </div>
          <div class="flex h-10.5 text-center">
            <div v-for="day in days" :key="day.key" :class="getDayClass(day)" :style="{ width: `${DAY_WIDTH}px` }">
              <div class="text-[11px] leading-3.5 first-letter:uppercase">{{ day.weekday }}</div>
              <div class="leading-6">{{ day.date }}</div>
            </div>
          </div>
        </div>

        <div class="absolute top-18.5 bottom-0 left-0 flex bg-surface">
          <div v-for="day in days" :key="day.key" :class="{ 'bg-accent/12': day.key === today, 'bg-white/3': day.key !== today && day.weekend }" :style="{ width: `${DAY_WIDTH}px` }" />
        </div>

        <div class="relative py-2.5">
          <div v-for="(row, index) in rows" :key="index" class="relative h-11">
            <div v-for="bar in row" :key="bar.start" class="absolute top-1.75 h-7.5 rounded-xs border border-black/30" :style="{ left: `${bar.start * DAY_WIDTH + 2}px`, width: `${(bar.end - bar.start + 1) * DAY_WIDTH - 4}px`, background: EVENT_COLORS[bar.type] }">
              <SFTooltip position="bottom left">
                <div class="sticky left-0 -my-1.25 -ml-px w-max pl-1.25">
                  <img :src="`/res/events/${bar.type}.webp`" alt="" draggable="false" class="h-9.5 w-auto max-w-none" />
                </div>
                <button type="button" class="absolute inset-0 cursor-[inherit] focus-visible:outline-2 focus-visible:outline-accent" :aria-label="localize.global(`general.events.${bar.type}`)" />
                <template #content>
                  <div class="flex gap-3">
                    <img :src="`/res/events/${bar.type}.webp`" alt="" class="h-12 w-auto self-start" />
                    <div>
                      <div class="mb-1 font-bold text-white">{{ localize.global(`general.events.${bar.type}`) }}</div>
                      <div class="whitespace-pre-line">{{ getDescription(bar.type) }}</div>
                    </div>
                  </div>
                </template>
              </SFTooltip>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import SFTooltip from '@library/SFTooltip.vue'
import { getDateLocale, hasTranslation, useLocalize } from '@utils/localization'
import { sequence, useInterval } from '@utils/utils'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import { EVENT_COLORS, EVENT_PERIODS, type EventType } from '~/playa/events'

defineOptions({
  name: 'EventsPage'
})

type TimelineDay = {
  key: number
  date: number
  weekday: string
  weekend: boolean
}

type TimelineBar = {
  type: EventType
  start: number
  end: number
}

const DAY_WIDTH = 44
const PAST_DAYS = 2

const localize = useLocalize('events')

const scrollerElement = useTemplateRef('scroller-ref')

const today = ref(new Date().setHours(0, 0, 0, 0))

useInterval(() => {
  today.value = new Date().setHours(0, 0, 0, 0)
}, 60000)

const firstDay = new Date(Math.min(...EVENT_PERIODS.map((period) => period.start.getTime())))

const todayIndex = computed(() => getDayIndex(new Date(today.value)))

const days = computed(() => {
  const format = new Intl.DateTimeFormat(getDateLocale(), { weekday: 'short' })
  const lastIndex = Math.max(todayIndex.value + 80, ...EVENT_PERIODS.map((period) => getDayIndex(period.end)))

  return sequence(lastIndex + 1).map((index): TimelineDay => {
    const date = new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate() + index)

    return {
      key: date.getTime(),
      date: date.getDate(),
      weekday: format.format(date),
      weekend: [0, 5, 6].includes(date.getDay())
    }
  })
})

const months = computed(() => {
  const format = new Intl.DateTimeFormat(getDateLocale(), { month: 'long' })
  const starts = days.value.flatMap((day, index) => (index === 0 || day.date === 1 ? [index] : []))

  return starts.map((start, index) => {
    const length = (starts[index + 1] ?? days.value.length) - start

    return {
      key: days.value[start].key,
      days: length,
      title: length > 3 ? format.format(days.value[start].key) : ''
    }
  })
})

const EVENT_ORDER = Object.keys(EVENT_COLORS)

function compareTypes(a: EventType, b: EventType) {
  return EVENT_ORDER.indexOf(a) - EVENT_ORDER.indexOf(b)
}

function getBars() {
  const bars: TimelineBar[] = []

  for (const period of [...EVENT_PERIODS].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const start = getDayIndex(period.start)
    const end = getDayIndex(period.end)

    for (const type of period.events) {
      const last = bars.filter((bar) => bar.type === type).at(-1)

      if (last && start <= last.end + 1) {
        last.end = Math.max(last.end, end)
      } else {
        bars.push({
          type,
          start,
          end
        })
      }
    }
  }

  return bars
}

const rows = computed(() => {
  const bars = getBars()
  const firstVisible = todayIndex.value - PAST_DAYS
  const visible = bars.filter((bar) => bar.end >= firstVisible).sort((a, b) => a.start - b.start || b.end - a.end || compareTypes(a.type, b.type))
  const past = bars.filter((bar) => bar.end < firstVisible).sort((a, b) => b.end - a.end || a.start - b.start || compareTypes(a.type, b.type))

  const result: TimelineBar[][] = []

  for (const bar of [...visible, ...past]) {
    const row = result.find((others) => others.every((other) => other.end < bar.start || other.start > bar.end))

    if (row) {
      row.push(bar)
    } else {
      result.push([bar])
    }
  }

  return result
})

function getDayIndex(date: Date) {
  return Math.round((date.getTime() - firstDay.getTime()) / 86400000)
}

function getDescription(type: EventType) {
  const key = `general.event_descriptions.${type}`

  return hasTranslation(key) ? localize.global(key) : localize(`descriptions.${type}`)
}

function getDayClass(day: TimelineDay) {
  if (day.key === today.value) {
    return 'font-bold text-accent'
  } else if (day.key > today.value && day.weekend) {
    return 'font-bold text-white'
  } else {
    return 'text-white/50'
  }
}

onMounted(() => {
  scrollerElement.value!.scrollLeft = (todayIndex.value - PAST_DAYS) * DAY_WIDTH
})

const dragging = ref(false)

let dragStart = 0

function startDrag(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || event.button !== 0) return

  dragging.value = true
  dragStart = event.clientX + scrollerElement.value!.scrollLeft
}

function moveDrag(event: PointerEvent) {
  if (!dragging.value) return

  const track = event.currentTarget as HTMLElement
  track.setPointerCapture(event.pointerId)

  scrollerElement.value!.scrollLeft = dragStart - event.clientX
}
</script>
