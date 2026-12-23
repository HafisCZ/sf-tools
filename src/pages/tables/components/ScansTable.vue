<template>
  <SFTable dense fixed class="mx-auto mt-3 w-300 max-w-full [&>table]:min-w-225">
    <template #header>
      <SFTableRow>
        <SFTableHeader class="w-14">
          <div class="flex justify-center">
            <SFCheckbox :model-value="props.selection === 'all'" :indeterminate="props.selection === 'some'" :aria-label="localize('select_all')" @update:model-value="emit('toggle-all')" />
          </div>
        </SFTableHeader>
        <SFTableHeader class="w-55">{{ localize.global('tables.formats.date') }}</SFTableHeader>
        <SFTableHeader align="right" class="w-28">{{ localize.global('general.players') }}</SFTableHeader>
        <SFTableHeader align="right" class="w-28">{{ localize.global('general.guilds') }}</SFTableHeader>
        <SFTableHeader class="pl-10!">{{ localize('servers') }}</SFTableHeader>
        <SFTableHeader class="w-65">{{ localize.global('general.tags') }}</SFTableHeader>
      </SFTableRow>
    </template>
    <SFTableRow v-for="scan in visibleItems" :key="scan.timestamp" class="cursor-pointer select-none" :class="props.selected.has(String(scan.timestamp)) ? 'bg-tint-strong' : 'hover:bg-tint'" @click="emit('select', String(scan.timestamp), $event.shiftKey)">
      <SFTableCell @click.stop="shiftHeld = $event.shiftKey">
        <div class="flex justify-center">
          <SFCheckbox :model-value="props.selected.has(String(scan.timestamp))" :aria-label="`${scan.date} ${scan.time}`" @update:model-value="emit('select', String(scan.timestamp), shiftHeld)" />
        </div>
      </SFTableCell>
      <SFTableCell>
        <span class="block font-bold">{{ scan.date }}</span>
        <span class="block text-xs text-white/50">{{ scan.time }}</span>
      </SFTableCell>
      <SFTableCell align="right">{{ scan.players.length || '' }}</SFTableCell>
      <SFTableCell align="right">{{ scan.groups.length || '' }}</SFTableCell>
      <SFTableCell class="truncate pl-10!">
        {{ scan.servers.slice(0, 3).join(', ') }}
        <span v-if="scan.servers.length > 3" class="text-white/50">+{{ scan.servers.length - 3 }}</span>
      </SFTableCell>
      <SFTableCell class="truncate">
        <span v-for="tag in scan.tags" :key="tag" class="mr-1 rounded px-2.5 py-1 text-[13px] leading-tight font-bold" :style="getTagStyle(tag)">{{ tag }}</span>
      </SFTableCell>
    </SFTableRow>
  </SFTable>
  <div ref="sentinel-ref" />
</template>

<script setup lang="ts">
import { ref, toRef, useTemplateRef } from 'vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import { useLocalize } from '@utils/localization'
import { getTagStyle, useIncrementalList } from '~/pages/stats/stats'
import { type Scan, type ScanSelection } from '~/pages/tables/scans'

defineOptions({
  name: 'ScansTable'
})

const props = defineProps<{
  /**
   * Shown scans, newest first
   */
  scans: Scan[]
  /**
   * Keys of the selected scans, their timestamps as text
   */
  selected: Set<string>
  /**
   * How many of the shown scans are selected
   */
  selection: ScanSelection
}>()

const emit = defineEmits<{
  /**
   * A scan's row or checkbox was clicked, range is true with Shift held
   */
  select: [key: string, range: boolean]
  /**
   * The header checkbox was clicked
   */
  'toggle-all': []
}>()

const localize = useLocalize('tables.scans')

const shiftHeld = ref(false)

const { visibleItems } = useIncrementalList(toRef(props, 'scans'), 25, useTemplateRef('sentinel-ref'))
</script>
