<template>
  <div v-if="!summary.beatable" class="flex flex-col gap-1 py-5 text-center">
    <SFParagraph class="font-bold text-danger">{{ localize('not_beatable') }}</SFParagraph>
    <SFParagraph type="muted" size="sm">{{ localize(props.guild ? 'damage_guild' : 'damage', { min: formatDamage(props.result.dailyDamage.min), max: formatDamage(props.result.dailyDamage.max), average: formatDamage(props.result.dailyDamage.average) }) }}</SFParagraph>
  </div>
  <div v-else class="@container">
    <div class="grid grid-cols-7">
      <div v-for="name in weekdays" :key="name" class="px-2.5 py-2 text-right text-xs text-white/55 @max-[460px]:px-1.5">{{ name }}</div>
      <div v-for="(cell, index) in summary.cells" :key="cell.key" class="relative h-17 border-t border-white/10 px-2.5 py-2 text-right tabular-nums @max-[460px]:h-14 @max-[460px]:px-1.5" :class="{ 'border-l': index % 7 !== 0 }">
        <div v-if="cell.type === 'filler'" class="text-xs text-white/35">{{ cell.label }}</div>
        <template v-else>
          <div class="flex justify-between gap-1 text-xs whitespace-nowrap">
            <span class="text-danger @max-[460px]:hidden">{{ Math.round(100 * cell.health.average) }}%</span>
            <span class="ml-auto text-white/75">{{ cell.label }}</span>
          </div>
          <div class="mt-1.5 text-base leading-5 font-bold @max-[460px]:text-xs" :class="cell.chance >= 0.5 ? 'text-accent' : 'text-white'">{{ formatChance(cell.chance) }}</div>
          <div class="absolute inset-x-0 bottom-0 h-0.5">
            <div class="absolute inset-y-0 left-0 bg-[#dc2626]/50" :style="{ width: `${100 * cell.health.max}%` }" />
            <div class="absolute inset-y-0 left-0 bg-[#dc2626]" :style="{ width: `${100 * cell.health.min}%` }" />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFParagraph from '@library/SFParagraph.vue'
import { getDateLocale, useLocalize } from '@utils/localization'
import { type PortalRange, type PortalResult } from '~/sim/portal'

defineOptions({
  name: 'PortalCalendar'
})

type PortalCell =
  | {
      type: 'filler'
      key: string
      label: string
    }
  | {
      type: 'day'
      key: string
      label: string
      chance: number
      health: PortalRange
    }

type PortalSummary = {
  beatable: boolean
  cells: PortalCell[]
}

const props = defineProps<{
  result: PortalResult
  guild?: boolean
}>()

const localize = useLocalize('portal')

const weekdays = computed(() => {
  const format = new Intl.DateTimeFormat(getDateLocale(), { weekday: 'short' })

  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)))
})

const summary = computed((): PortalSummary => {
  const firstDay = props.result.firstDay
  const winsPerDay = props.result.winsPerDay

  const monthFormat = new Intl.DateTimeFormat(getDateLocale(), { day: 'numeric', month: 'short' })

  const getDate = (days: number) => new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate() + days)

  let totalWins = 0
  let last = winsPerDay.length

  const chances = winsPerDay.map((wins, index) => {
    totalWins += wins

    const chance = totalWins / props.result.iterations

    if (last === winsPerDay.length && chance >= 0.99) {
      last = index + 1
    }

    return chance
  })

  const cells: PortalCell[] = []
  const fillers = (firstDay.getDay() + 6) % 7

  for (let index = fillers; index > 0; index--) {
    cells.push({ type: 'filler', key: `filler-${index}`, label: String(getDate(-index).getDate()) })
  }

  chances.slice(0, last).forEach((chance, index) => {
    const date = getDate(index)

    cells.push({ type: 'day', key: `day-${index}`, label: date.getDate() === 1 ? monthFormat.format(date) : String(date.getDate()), chance, health: props.result.bossHealthPerDay[index] })
  })

  while (cells.length % 7 !== 0) {
    cells.push({ type: 'filler', key: `end-${cells.length}`, label: '' })
  }

  return {
    beatable: chances[chances.length - 1] >= 0.5,
    cells
  }
})

function formatDamage(damage: number) {
  return Number((100 * damage).toFixed(1))
}

function formatChance(chance: number) {
  if (chance > 0 && chance < 0.001) {
    return '<0.1%'
  } else if (chance >= 0.9995 && chance < 1) {
    return '99.9%'
  } else {
    return `${Number((100 * chance).toFixed(1))}%`
  }
}
</script>
