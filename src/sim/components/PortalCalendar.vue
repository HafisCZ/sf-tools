<template>
  <div v-if="!summary.beatable" class="flex flex-col gap-1 py-5 text-center">
    <SFParagraph class="font-bold text-danger">{{ localize('not_beatable') }}</SFParagraph>
    <SFParagraph type="muted" size="sm">{{ localize(props.guild ? 'damage_guild' : 'damage', { min: formatDamage(props.result.dailyDamage.min), max: formatDamage(props.result.dailyDamage.max), average: formatDamage(props.result.dailyDamage.average) }) }}</SFParagraph>
  </div>
  <div v-else class="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-line bg-line">
    <div v-for="name in weekdays" :key="name" class="bg-black/15 py-1.5 text-center text-xs font-bold text-muted">{{ name }}</div>
    <template v-for="cell in summary.cells" :key="cell.key">
      <div v-if="cell.type === 'filler'" class="h-[58px] bg-surface px-2 py-1.5 text-xs font-bold text-faint max-sm:h-12">{{ cell.label }}</div>
      <div v-else class="relative flex h-[58px] flex-col justify-between bg-surface px-2 py-1.5 max-sm:h-12" :style="{ backgroundImage: `linear-gradient(rgb(255 165 0 / ${0.06 + 0.5 * cell.chance}), rgb(255 165 0 / ${0.06 + 0.5 * cell.chance}))` }">
        <span class="flex justify-between gap-1 text-xs font-bold">
          <span class="whitespace-nowrap text-body">{{ cell.label }}</span>
          <span class="text-2xs text-danger max-sm:hidden">{{ Math.round(100 * cell.health.average) }}%</span>
        </span>
        <span class="text-right text-sm font-bold text-white max-sm:text-xs">{{ formatChance(cell.chance) }}</span>
        <span class="absolute inset-x-0 bottom-0 h-[3px] bg-black/35">
          <span class="absolute inset-y-0 left-0 bg-[#dc2626]/50" :style="{ width: `${100 * cell.health.max}%` }" />
          <span class="absolute inset-y-0 left-0 bg-[#dc2626]" :style="{ width: `${100 * cell.health.min}%` }" />
        </span>
      </div>
    </template>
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
