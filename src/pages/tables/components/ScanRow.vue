<template>
  <SFTableRow class="cursor-pointer" :class="props.selected ? 'bg-tint-strong' : 'hover:bg-tint'" @click="emit('open')">
    <SFTableCell @click.stop="range = $event.shiftKey">
      <div class="flex justify-center">
        <SFCheckbox :model-value="props.selected" :aria-label="`${props.scan.date} ${props.scan.time}`" @update:model-value="emit('mark', range)" />
      </div>
    </SFTableCell>
    <SFTableCell>
      <span class="block font-bold">{{ props.scan.date }}</span>
      <span class="block text-xs text-white/50">{{ props.scan.time }}</span>
    </SFTableCell>
    <SFTableCell align="right">{{ props.scan.players.length || '' }}</SFTableCell>
    <SFTableCell align="right">{{ props.scan.groups.length || '' }}</SFTableCell>
    <SFTableCell class="truncate pl-10!">
      {{ props.scan.servers.slice(0, 3).join(', ') }}
      <span v-if="props.scan.servers.length > 3" class="text-white/50">+{{ props.scan.servers.length - 3 }}</span>
    </SFTableCell>
    <SFTableCell class="truncate">
      <span v-for="tag in props.scan.tags" :key="tag" class="mr-1 rounded px-2.5 py-1 text-[13px] leading-tight font-bold" :style="getTagStyle(tag)">{{ tag }}</span>
    </SFTableCell>
  </SFTableRow>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableRow from '@library/SFTableRow.vue'
import { getTagStyle } from '~/pages/stats/stats'
import { type Scan } from '~/pages/tables/scans'

defineOptions({
  name: 'ScanRow'
})

const props = defineProps<{
  /**
   * Scan the row shows
   */
  scan: Scan
  /**
   * The scan is selected
   */
  selected: boolean
}>()

const emit = defineEmits<{
  /**
   * The row was clicked to open the scan
   */
  open: []
  /**
   * The checkbox of the scan was clicked, range is true with Shift held
   */
  mark: [range: boolean]
}>()

const range = ref(false)
</script>
