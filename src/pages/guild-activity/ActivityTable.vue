<template>
  <table class="sftools-table static! mt-0! text-base! whitespace-nowrap">
    <thead class="sticky top-0 z-2 text-white">
      <tr>
        <th rowspan="2" scope="col" class="sticky left-0 z-1 border-r border-b-2 border-white bg-page px-3.5 font-light">{{ localize.global('general.rank3') }}</th>
        <th rowspan="2" scope="col" class="min-w-25 border-r border-b-2 border-white bg-page px-[7px] font-light">{{ props.totalLabel }}</th>
        <th v-for="(day, index) in props.days" :key="day.day" :colspan="day.columns" scope="colgroup" class="h-8 border-white bg-page font-light" :class="{ 'border-r': index < props.days.length - 1 }">{{ day.label }}</th>
      </tr>
      <tr>
        <slot name="columns" />
      </tr>
    </thead>
    <tbody class="theme-dark">
      <tr v-for="row in props.rows" :key="row.id" class="bg-surface">
        <th scope="row" class="border-right-thin sticky left-0 z-1 bg-surface px-3.5 font-light">{{ row.name }}</th>
        <td class="border-right-thin px-[7px]" :class="{ 'text-white/55': row.total.empty }" :style="{ background: row.total.background }">{{ row.total.text }}</td>
        <slot name="cells" :cells="row.cells" />
      </tr>
    </tbody>
    <tfoot class="sticky bottom-0 z-2 text-white">
      <tr class="[&>*]:border-t-2 [&>*]:border-t-white [&>*]:bg-page">
        <th scope="row" class="sticky left-0 z-1 h-8.5 border-r border-white px-3.5 font-light">{{ props.footerLabel }}</th>
        <td class="border-r border-white">{{ props.footerTotal }}</td>
        <slot name="footer" />
      </tr>
    </tfoot>
  </table>
</template>

<script setup lang="ts" generic="TCell">
import { useLocalize } from '@utils/localization'
import { type TableDay, type TableRow } from './guild-activity'

defineOptions({
  name: 'ActivityTable'
})

const props = defineProps<{
  /**
   * Days above the columns
   */
  days: TableDay[]
  /**
   * Members with their total and cells
   */
  rows: TableRow<TCell>[]
  /**
   * Header of the total column
   */
  totalLabel: string
  /**
   * Text at the start of the bottom row
   */
  footerLabel: string
  /**
   * Total in the bottom row
   */
  footerTotal?: string
}>()

defineSlots<{
  /**
   * Header cells under the days
   */
  columns(): unknown
  /**
   * Cells of one member
   */
  cells(props: { cells: TCell[] }): unknown
  /**
   * Cells of the bottom row
   */
  footer(): unknown
}>()

const localize = useLocalize('guild_activity')
</script>
