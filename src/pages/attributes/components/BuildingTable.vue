<template>
  <GlassPane>
    <SFHeading level="5" class="px-4 pt-3.5 pb-1">{{ props.title }}</SFHeading>
    <SFTable dense plain class="px-1 pb-2">
      <template #header>
        <SFTableRow>
          <SFTableHeader v-for="(column, index) in props.columns" :key="index" :align="index === 0 ? 'left' : 'right'" class="whitespace-nowrap">
            {{ column }}
          </SFTableHeader>
        </SFTableRow>
      </template>
      <SFTableRow v-for="(row, index) in props.rows" :key="index">
        <SFTableCell v-for="(cell, cellIndex) in row" :key="cellIndex" :align="cellIndex === 0 ? 'left' : 'right'" class="whitespace-nowrap first:font-bold first:text-white">
          {{ cell }}
        </SFTableCell>
      </SFTableRow>
    </SFTable>
  </GlassPane>
</template>

<script setup lang="ts">
import SFHeading from '@library/SFHeading.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import GlassPane from '~/pages/components/GlassPane.vue'

defineOptions({
  name: 'BuildingTable'
})

const props = defineProps<{
  /**
   * Name of the building, shown above the table
   */
  title: string
  /**
   * Header of each column
   */
  columns: string[]
  /**
   * Rows of already formatted cells, one value per column
   */
  rows: string[][]
}>()
</script>
