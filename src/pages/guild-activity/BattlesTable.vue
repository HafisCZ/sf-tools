<template>
  <ActivityTable :days="props.table.days" :rows="props.table.rows" :total-label="localize('battles.joined')" :footer-label="localize('battles.joined')">
    <template #columns>
      <th v-for="column in props.table.columns" :key="column.id" scope="col" class="border-b-2 border-white bg-page px-[3px] pb-[5px] font-light" :class="{ 'border-r': column.last, 'align-bottom': column.battle, 'text-white/55': !column.battle }" :style="{ minWidth: `${column.width}px` }">
        <template v-if="column.battle">
          <div class="inline-block rotate-180 text-left text-[15px] leading-4.5 [writing-mode:vertical-rl]">{{ column.battle.enemy }}</div>
          <div class="mt-[5px] mb-0.5 flex justify-center">
            <img :src="`/res/guild-activity/${column.battle.type}.webp`" :alt="localize(`battles.${column.battle.type}`)" :title="localize(`battles.${column.battle.type}`)" class="size-5 object-contain" />
          </div>
          <div class="text-[70%] leading-3.5">{{ formatDate(column.battle.timestamp, false) }}</div>
        </template>
        <template v-else>-</template>
      </th>
    </template>
    <template #cells="{ cells }">
      <td v-for="(joined, index) in cells" :key="props.table.columns[index].id" class="border-white px-[3px]" :class="[joined === undefined ? 'text-white/55' : joined ? 'text-[#7ccf8b]' : 'bg-[#a5372a]', { 'border-r': props.table.columns[index].last }]">
        <template v-if="joined === undefined">-</template>
        <div v-else role="img" :aria-label="localize(joined ? 'battles.joined' : 'battles.missed')">
          <SFIcon :name="joined ? 'check' : 'xmark'" class="align-middle text-sm" />
        </div>
      </td>
    </template>
    <template #footer>
      <td v-for="column in props.table.columns" :key="column.id" class="border-white" :class="{ 'border-r': column.last, 'text-white/55': !column.battle }">{{ column.battle ? column.joined : '-' }}</td>
    </template>
  </ActivityTable>
</template>

<script setup lang="ts">
import SFIcon from '@library/SFIcon.vue'
import { formatDate } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import ActivityTable from './ActivityTable.vue'
import { type BattlesTableData } from './guild-activity'

defineOptions({
  name: 'BattlesTable'
})

const props = defineProps<{
  /**
   * Fights and members to show
   */
  table: BattlesTableData
}>()

const localize = useLocalize('guild_activity')
</script>
