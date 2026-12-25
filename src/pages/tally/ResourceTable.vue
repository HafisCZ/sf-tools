<template>
  <SFTable dense fixed>
    <template #header>
      <tr>
        <SFTableHeader class="max-md:w-10 max-md:px-2!">
          <span class="max-md:sr-only">{{ localize('resource') }}</span>
        </SFTableHeader>
        <SFTableHeader align="right" class="max-md:w-[30%] max-md:px-1.5! md:w-34">{{ localize('start_amount') }}</SFTableHeader>
        <SFTableHeader align="right" class="max-md:px-1.5! md:w-34">{{ localize('difference') }}</SFTableHeader>
        <SFTableHeader align="right" class="max-md:w-[30%] max-md:px-1.5! md:w-34">{{ localize('current_amount') }}</SFTableHeader>
      </tr>
    </template>
    <template v-for="category in props.categories" :key="category.key">
      <SFTableRow>
        <SFTableCell colspan="4" class="pt-3.5! text-xs font-bold tracking-wide text-accent uppercase">{{ localize(`categories.${category.key}`) }}</SFTableCell>
      </SFTableRow>
      <SFTableRow v-for="row in category.rows" :key="row.key">
        <SFTableCell class="max-md:px-2!">
          <div class="flex items-center gap-2.5">
            <img :src="row.image" alt="" class="size-6 object-contain" />
            <span class="max-md:sr-only">{{ localize(`resources.${row.key}`) }}</span>
          </div>
        </SFTableCell>
        <SFTableCell align="right" class="whitespace-nowrap text-white max-md:px-1.5! max-md:text-[13px]">{{ category.hasStart ? formatAmount(row.start) : '' }}</SFTableCell>
        <SFTableCell align="right" class="text-xs whitespace-nowrap text-muted max-md:px-1.5!">{{ category.hasStart ? formatDifference((row.current ?? 0) - (row.start ?? 0)) : '' }}</SFTableCell>
        <SFTableCell align="right" class="whitespace-nowrap text-white max-md:px-1.5! max-md:text-[13px]">{{ formatAmount(row.current) }}</SFTableCell>
      </SFTableRow>
    </template>
  </SFTable>
</template>

<script setup lang="ts">
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import { formatSpacedNumber } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { formatDifference, type TallyCategory } from './tally'

defineOptions({
  name: 'ResourceTable'
})

const props = defineProps<{
  /**
   * Categories listed below each other, each with its rows
   */
  categories: TallyCategory[]
}>()

const localize = useLocalize('tally')

function formatAmount(value: number | undefined) {
  return value === undefined ? '-' : formatSpacedNumber(value)
}
</script>
