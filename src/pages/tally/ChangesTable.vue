<template>
  <SFTable dense fixed>
    <template #header>
      <tr>
        <SFTableHeader class="w-28 md:w-48">{{ localize('time') }}</SFTableHeader>
        <SFTableHeader>
          <div class="flex items-center justify-between gap-3">
            {{ localize('changes') }}
            <SFSelect v-model="filter" :options="filterOptions" size="sm" class="w-50 text-sm font-normal max-md:w-40" />
          </div>
        </SFTableHeader>
      </tr>
    </template>
    <SFTableRow v-if="rows.length === 0">
      <SFTableCell class="text-muted">-</SFTableCell>
      <SFTableCell class="text-muted">-</SFTableCell>
    </SFTableRow>
    <SFTableRow v-for="row in rows" :key="row.key">
      <SFTableCell class="text-muted">{{ formatTime(row.time) }}</SFTableCell>
      <SFTableCell>
        <ul class="flex flex-wrap items-center gap-x-5.5 gap-y-1">
          <li v-for="(entry, index) in row.entries" :key="index" :title="entry.name" class="flex items-center gap-1.5 whitespace-nowrap" :class="[entry.value > 0 ? 'text-success' : 'text-danger', { 'opacity-45': !entry.matches }]">
            {{ formatDifference(entry.value) }}
            <img :src="entry.image" :alt="entry.name" class="size-6.5 object-contain" />
          </li>
        </ul>
      </SFTableCell>
    </SFTableRow>
  </SFTable>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFSelect from '@library/SFSelect.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import { type SelectOption } from '@utils/components'
import { formatDate } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { type ItemModel } from '~/core/models/item'
import { formatDifference, RESOURCES, type TallyChange, type TallyFilter } from './tally'

defineOptions({
  name: 'ChangesTable'
})

type ChangeEntry = {
  name: string
  image: string
  value: number
  matches: boolean
}

const props = defineProps<{
  /**
   * Changes to list, newest first
   */
  changes: TallyChange[]
}>()

/**
 * Changes that stay in the list, the other amounts of the same update are faded
 */
const filter = defineModel<TallyFilter>('filter', { required: true })

const localize = useLocalize('tally')

const filterOptions = computed((): SelectOption<TallyFilter>[] => {
  const changed = RESOURCES.filter((resource) => props.changes.some((change) => change.amounts.some((amount) => amount.resource.key === resource.key)))

  return [
    {
      value: 'all',
      label: localize('all_changes')
    },
    {
      value: 'items',
      label: localize('resources.items'),
      image: '/res/rewards/item.webp'
    },
    {
      value: 'epics',
      label: localize('epics'),
      image: '/res/rewards/item_epic.webp'
    },
    ...changed.map((resource) => ({
      value: resource.key,
      label: localize(`resources.${resource.key}`),
      image: resource.image
    }))
  ]
})

const rows = computed(() =>
  props.changes
    .map((change, index) => ({
      key: props.changes.length - index,
      time: change.time,
      entries: listEntries(change)
    }))
    .filter((row) => row.entries.some((entry) => entry.matches))
)

function listEntries(change: TallyChange): ChangeEntry[] {
  return [
    ...change.amounts.map((amount) => ({
      name: localize(`resources.${amount.resource.key}`),
      image: amount.resource.image,
      value: amount.value,
      matches: filter.value === 'all' || filter.value === amount.resource.key
    })),
    ...change.gained.map((item) => ({
      name: item.Name,
      image: item.ImageUrl,
      value: 1,
      matches: isItemShown(item)
    })),
    ...change.lost.map((item) => ({
      name: item.Name,
      image: item.ImageUrl,
      value: -1,
      matches: isItemShown(item)
    }))
  ]
}

function isItemShown(item: ItemModel) {
  return filter.value === 'all' || filter.value === 'items' || (filter.value === 'epics' && item.IsEpic)
}

function formatTime(time: number) {
  return `${formatDate(time, true, false)} ${new Date(time).toLocaleTimeString('en-GB')}`
}
</script>
