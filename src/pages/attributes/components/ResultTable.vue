<template>
  <GlassPane>
    <div class="flex items-center gap-1 px-4 pt-3.5 pb-1">
      <SFHeading level="6" class="mr-auto">{{ props.title }}</SFHeading>
      <img v-for="image in props.images" :key="image" :src="image" alt="" class="size-8 object-contain" />
    </div>
    <SFTable dense plain class="px-1 pb-1.5">
      <template v-if="props.columns" #header>
        <SFTableRow>
          <SFTableHeader class="p-0!" />
          <SFTableHeader v-for="column in props.columns" :key="column.label" align="right" class="whitespace-nowrap max-lg:px-1.5! last:pr-3!">
            <span class="inline-flex items-center gap-1.5">
              <img v-if="column.image" :src="column.image" alt="" class="size-4 max-w-none object-contain" />
              {{ column.label }}
            </span>
          </SFTableHeader>
        </SFTableRow>
      </template>
      <SFTableRow v-for="row in props.rows" :key="row.label">
        <SFTableCell class="text-white/75 max-lg:pr-1.5! max-sm:text-[13px]">
          <span class="flex items-center gap-2">
            <img v-if="row.image" :src="row.image" alt="" class="size-5 max-w-none object-contain" />
            {{ row.label }}
          </span>
        </SFTableCell>
        <SFTableCell v-for="(value, index) in row.values" :key="index" align="right" class="font-bold whitespace-nowrap text-white max-lg:px-1.5! last:pr-3! max-sm:text-[13px]">
          <FormulaValue v-if="value && row.formulas?.[index]" :label="row.label" :value="value" :formula="row.formulas[index]" />
          <template v-else>{{ value }}</template>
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
import { type Formula } from '../formulas'
import FormulaValue from './FormulaValue.vue'
import GlassPane from '~/pages/components/GlassPane.vue'

defineOptions({
  name: 'ResultTable'
})

const props = defineProps<{
  /**
   * Name of the group of results, shown above the table
   */
  title: string
  /**
   * Pictures shown next to the title
   */
  images?: string[]
  /**
   * Headers of the value columns
   */
  columns?: {
    label: string
    image?: string
  }[]
  /**
   * Label of each row with its already formatted values, null leaves the cell empty
   */
  rows: {
    label: string
    image?: string
    values: (string | null)[]
    /**
     * Formula of each value, null shows the value without a tooltip
     */
    formulas?: (Formula | null)[]
  }[]
}>()
</script>
