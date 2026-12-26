<template>
  <SFTable dense fixed>
    <template #header>
      <tr>
        <SFTableHeader class="w-28 md:w-48">{{ localize('time') }}</SFTableHeader>
        <SFTableHeader>{{ localize('changes') }}</SFTableHeader>
      </tr>
    </template>
    <SFTableRow v-if="props.changes.length === 0">
      <SFTableCell class="text-muted">-</SFTableCell>
      <SFTableCell class="text-muted">-</SFTableCell>
    </SFTableRow>
    <SFTableRow v-for="(change, index) in props.changes" :key="props.changes.length - index">
      <SFTableCell class="text-muted">{{ formatTime(change.time) }}</SFTableCell>
      <SFTableCell>
        <ul class="flex flex-wrap items-center gap-x-5.5 gap-y-1">
          <li v-for="(entry, entryIndex) in listEntries(change)" :key="entryIndex" :title="entry.name" class="flex items-center gap-1.5 whitespace-nowrap" :class="entry.value > 0 ? 'text-success' : 'text-danger'">
            {{ formatDifference(entry.value) }}
            <img :src="entry.image" :alt="entry.name" class="size-6.5 object-contain" />
          </li>
        </ul>
      </SFTableCell>
    </SFTableRow>
  </SFTable>
</template>

<script setup lang="ts">
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import { formatDate } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { formatDifference, type TallyChange } from './tally'

defineOptions({
  name: 'ChangesTable'
})

type ChangeEntry = {
  name: string
  image: string
  value: number
}

const props = defineProps<{
  /**
   * Changes to list, newest first
   */
  changes: TallyChange[]
}>()

const localize = useLocalize('tally')

function listEntries(change: TallyChange): ChangeEntry[] {
  return [
    ...change.amounts.map((amount) => ({
      name: localize(`resources.${amount.resource.key}`),
      image: amount.resource.image,
      value: amount.value
    })),
    ...change.gained.map((item) => ({
      name: item.Name,
      image: item.ImageUrl,
      value: 1
    })),
    ...change.lost.map((item) => ({
      name: item.Name,
      image: item.ImageUrl,
      value: -1
    }))
  ]
}

function formatTime(time: number) {
  return `${formatDate(time, true, false)} ${new Date(time).toLocaleTimeString('en-GB')}`
}
</script>
