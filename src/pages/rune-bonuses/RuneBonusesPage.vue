<template>
  <Page width="1360px">
    <div class="fixed inset-0 -z-10 bg-[linear-gradient(rgb(15_15_16/0.25),rgb(15_15_16/0.45)),url(/res/backgrounds/arena.webp)] bg-cover bg-top" />

    <GlassPane class="max-h-[calc(100dvh-8.5rem)] overflow-auto">
      <table class="w-full min-w-[1100px] table-fixed border-separate border-spacing-0 text-center [&_td]:border-r [&_td]:border-b [&_td]:border-line [&_td]:px-1 [&_td]:py-1 [&_th]:border-r [&_th]:border-b [&_th]:border-line [&_th]:px-1 [&_th]:py-1.5">
        <colgroup>
          <col v-for="index in 3" :key="index" class="w-25" />
          <col v-for="index in columns.length * 2" :key="index" />
        </colgroup>
        <thead class="sticky top-0 z-1 bg-page">
          <tr>
            <th colspan="3" rowspan="3" scope="col" class="text-base">{{ localize('runes') }}</th>
            <th v-for="column in columns" :key="column.key" colspan="2" scope="colgroup">
              <div class="mb-1 flex justify-center gap-1">
                <img v-for="icon in column.icons" :key="icon" :src="`/res/rune${icon}.png`" alt="" class="size-6" />
              </div>
              {{ column.label }}
            </th>
          </tr>
          <tr>
            <th v-for="column in columns" :key="column.key" colspan="2" class="font-normal text-muted">{{ localize('cap', { value: column.cap }) }}</th>
          </tr>
          <tr>
            <template v-for="column in columns" :key="column.key">
              <th scope="col">{{ localize('min') }}</th>
              <th scope="col">{{ localize('max') }}</th>
            </template>
          </tr>
        </thead>
        <tbody>
          <template v-for="row in rows" :key="row.power">
            <tr :class="{ relative: row.note }">
              <td>
                {{ row.multiplier }}
                <div v-if="row.note" class="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-accent" />
              </td>
              <td v-if="row.unit" :rowspan="row.unitRows" class="text-xs font-bold">{{ row.unit }}</td>
              <td>{{ row.notation }}</td>
              <td v-for="cell in row.cells" :key="cell.key">{{ cell.text }}</td>
            </tr>
            <tr v-if="row.note">
              <td :colspan="row.isUnitEnd ? 3 : 1" />
              <td v-if="!row.isUnitEnd" />
              <td :colspan="columns.length * 2" class="text-xs text-accent">{{ row.note }}</td>
            </tr>
          </template>
        </tbody>
      </table>
    </GlassPane>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocalize } from '@utils/localization'
import GlassPane from '~/pages/components/GlassPane.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import { getRuneRange, RUNE_POWER_MAX, RUNE_POWER_MIN, type RuneKey } from '~/playa/runes'

defineOptions({
  name: 'RuneBonusesPage'
})

const UNITS = [
  'Thousand',
  'Million',
  'Billion',
  'Trillion',
  'Quadrillion',
  'Quintillion',
  'Sextillion',
  'Septillion',
  'Octillion',
  'Nonillion',
  'Decillion',
  'Undecillion',
  'Duodecillion',
  'Tredecillion',
  'Quattuordecillion',
  'Quindecillion',
  'Sexdecillion',
  'Septendecillion',
  'Octodecillion',
  'Novendecillion',
  'Vigintillion',
  'Unvigintillion',
  'Duovigintillion',
  'Trevigintillion',
  'Quattuorvigintillion',
  'Quinquavigintillion',
  'Sesvigintillion',
  'Septemvigintillion',
  'Octovigintillion',
  'Novemvigintillion',
  'Trigintillion',
  'Untrigintillion',
  'Duotrigintillion',
  'Trestrigintillion',
  'Quattuortrigintillion',
  'Quinquatrigintillion',
  'Sestrigintillion',
  'Septentrigintillion',
  'Octotrigintillion',
  'Noventrigintillion',
  'Quadragintillion',
  'Unquadragintillion',
  'Duoquadragintillion',
  'Trequadragintillion',
  'Quattuorquadragintillion',
  'Quinquadragintillion',
  'Sexquadragintillion',
  'Septenquadragintillion',
  'Octoquadragintillion',
  'Novemquadragintillion'
]

const NORMAL_CAP_POWERS = { min: 75, max: 50 }

const localize = useLocalize('rune_bonuses')

const columns = computed(() => [
  createColumn('ELEMENTAL_DAMAGE', localize('elemental_damage'), [10, 11, 12]),
  createColumn('EPIC_FIND', localize.global('general.rune2'), [2]),
  createColumn('GOLD', localize.global('general.rune1'), [1]),
  createColumn('SINGLE_RESISTANCE', localize('single_resistance'), [6, 7, 8]),
  createColumn('TOTAL_RESISTANCE', localize.global('general.rune9'), [9]),
  createColumn('HEALTH', localize.global('general.rune5'), [5]),
  createColumn('XP', localize.global('general.rune4'), [4]),
  createColumn('ITEM_QUALITY', localize.global('general.rune3'), [3])
])

const rows = computed(() =>
  Array.from({ length: RUNE_POWER_MAX - RUNE_POWER_MIN + 1 }, (_, index) => {
    const power = RUNE_POWER_MIN + index

    return {
      power,
      note: getNote(power),
      isUnitEnd: power % 3 === 2,
      multiplier: 10 ** (power % 3),
      unit: power % 3 === 0 ? UNITS[power / 3 - 1].replace(/(?<=.)(decillion|(vi|tri|quadra)gintillion)$/, '\u00AD$1') : undefined,
      unitRows: Math.min(3, RUNE_POWER_MAX - power + 1) + [power, power + 1].filter(getNote).length,
      notation: `1e+${String(power).padStart(2, '0')}`,
      cells: columns.value.flatMap(({ key }) => [createCell(key, power, 'min'), createCell(key, power, 'max')])
    }
  })
)

function getNote(power: number) {
  if (power === NORMAL_CAP_POWERS.max) return localize('normal_max')
  if (power === NORMAL_CAP_POWERS.min) return localize('normal_min')

  return undefined
}

function createColumn(key: RuneKey, label: string, icons: number[]) {
  return { key, label, icons, cap: formatValue(key, getRuneRange(key, RUNE_POWER_MAX, true).max) }
}

function createCell(key: RuneKey, power: number, bound: 'min' | 'max') {
  const value = getRuneRange(key, power, true)[bound]
  const isChanged = power === RUNE_POWER_MIN || getRuneRange(key, power - 1, true)[bound] !== value

  return {
    key: `${key}_${bound}`,
    text: isChanged || power === NORMAL_CAP_POWERS[bound] ? formatValue(key, value) : ''
  }
}

function formatValue(key: RuneKey, value: number) {
  return key === 'ITEM_QUALITY' ? `+${value}` : `${value}%`
}
</script>
