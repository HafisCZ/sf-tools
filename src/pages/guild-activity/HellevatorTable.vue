<template>
  <ActivityTable :days="props.table.days" :rows="props.table.rows" :total-label="localize('hellevator.attacks')" :footer-label="localize('average')" :footer-total="props.table.averageAttacks">
    <template #columns>
      <th v-for="column in props.table.columns" :key="column.id" :colspan="column.hasDifference ? 2 : 1" scope="col" class="border-b-2 border-white bg-page px-[7px] pb-[5px] font-light" :class="{ 'border-r': column.last }" :style="{ minWidth: `${column.width}px` }">{{ localize(`hellevator.${column.field}`) }}</th>
    </template>
    <template #cells="{ cells }">
      <HellevatorCell v-for="(cell, index) in cells" :key="props.table.columns[index].id" :cell="cell" :column="props.table.columns[index]" />
    </template>
    <template #footer>
      <HellevatorCell v-for="(cell, index) in props.table.averages" :key="props.table.columns[index].id" :cell="cell" :column="props.table.columns[index]" />
    </template>
  </ActivityTable>
</template>

<script setup lang="ts">
import { useLocalize } from '@utils/localization'
import ActivityTable from './ActivityTable.vue'
import { type HellevatorTableData } from './guild-activity'
import HellevatorCell from './HellevatorCell.vue'

defineOptions({
  name: 'HellevatorTable'
})

const props = defineProps<{
  /**
   * Days, members and values to show
   */
  table: HellevatorTableData
}>()

const localize = useLocalize('guild_activity')
</script>
