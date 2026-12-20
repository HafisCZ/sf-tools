<template>
  <tr class="cursor-pointer" :class="props.selected ? 'bg-accent/12' : 'hover:bg-surface-hover'" @click="emit('open')">
    <td @click.stop="range = $event.shiftKey">
      <div class="flex justify-center">
        <SFCheckbox :model-value="props.selected" :aria-label="`${props.scan.date} ${props.scan.time}`" @update:model-value="emit('mark', range)" />
      </div>
    </td>
    <td>
      <span class="block font-bold">{{ props.scan.date }}</span>
      <span class="block text-xs text-white/50">{{ props.scan.time }}</span>
    </td>
    <td class="text-right">{{ props.scan.players.length || '' }}</td>
    <td class="text-right">{{ props.scan.groups.length || '' }}</td>
    <td class="truncate pl-10!">
      {{ props.scan.servers.slice(0, 3).join(', ') }}
      <span v-if="props.scan.servers.length > 3" class="text-white/50">+{{ props.scan.servers.length - 3 }}</span>
    </td>
    <td class="truncate">
      <span v-for="tag in props.scan.tags" :key="tag" class="mr-1 rounded px-2.5 py-1 text-[13px] leading-tight font-bold" :style="getTagStyle(tag)">{{ tag }}</span>
    </td>
  </tr>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import SFCheckbox from '@library/SFCheckbox.vue'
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
