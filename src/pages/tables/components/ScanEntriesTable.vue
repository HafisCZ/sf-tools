<template>
  <SFTable dense fixed class="mx-auto mt-3 w-300 max-w-full" :class="props.type === 'players' ? '[&>table]:min-w-275' : '[&>table]:min-w-225'">
    <template #header>
      <SFTableRow>
        <SFTableHeader class="w-14">
          <div class="flex justify-center">
            <SFCheckbox :model-value="props.selection === 'all'" :indeterminate="props.selection === 'some'" :aria-label="localize('select_all')" @update:model-value="emit('toggle-all')" />
          </div>
        </SFTableHeader>
        <SFTableHeader class="w-15" />
        <template v-if="props.type === 'players'">
          <SFTableHeader>{{ localize.global('general.player') }}</SFTableHeader>
          <SFTableHeader align="right" class="w-22.5">{{ localize.global('general.level') }}</SFTableHeader>
          <SFTableHeader class="w-45 pl-9!">{{ localize.global('general.class') }}</SFTableHeader>
          <SFTableHeader class="w-50">{{ localize.global('general.guild') }}</SFTableHeader>
          <SFTableHeader class="w-37.5">{{ localize.global('tables.scan') }}</SFTableHeader>
        </template>
        <template v-else>
          <SFTableHeader>{{ localize.global('general.guild') }}</SFTableHeader>
          <SFTableHeader align="right" class="w-27.5">{{ localize('members') }}</SFTableHeader>
          <SFTableHeader class="w-47.5 pl-10!">{{ localize.global('tables.scan') }}</SFTableHeader>
        </template>
        <SFTableHeader class="w-37.5">{{ localize.global('general.tags') }}</SFTableHeader>
      </SFTableRow>
    </template>
    <SFTableRow v-for="entry in visibleItems" :key="entry.key" class="cursor-pointer select-none" :class="props.selected.has(entry.key) ? 'bg-tint-strong' : 'hover:bg-tint'" @click="emit('select', entry.key, $event.shiftKey)" @contextmenu.prevent="emit('menu', entry.data, $event)">
      <SFTableCell @click.stop="shiftHeld = $event.shiftKey">
        <div class="flex justify-center">
          <SFCheckbox :model-value="props.selected.has(entry.key)" :aria-label="entry.name" @update:model-value="emit('select', entry.key, shiftHeld)" />
        </div>
      </SFTableCell>
      <SFTableCell>
        <img :src="entry.player ? getClassImageUrl(entry.player.Class) : '/res/group.png'" alt="" class="block size-7.5 object-contain" />
      </SFTableCell>
      <SFTableCell class="truncate">
        <span class="block truncate font-bold">{{ entry.name }}</span>
        <span class="block text-xs text-white/50">
          {{ entry.server }}
          <SFIcon v-if="entry.linked" name="link" class="ml-1.5 text-[10px] text-white/40" />
        </span>
      </SFTableCell>
      <template v-if="entry.player">
        <SFTableCell align="right">{{ entry.player.Level }}</SFTableCell>
        <SFTableCell class="truncate pl-9!">{{ localize.global(`general.class${entry.player.Class}`) }}</SFTableCell>
        <SFTableCell class="truncate">{{ entry.player.Group.Name }}</SFTableCell>
        <SFTableCell>
          <span class="block font-bold">{{ entry.scan.date }}</span>
          <span class="block text-xs text-white/50">{{ entry.scan.time }}</span>
        </SFTableCell>
      </template>
      <template v-else>
        <SFTableCell align="right">{{ entry.members }}</SFTableCell>
        <SFTableCell class="pl-10!">
          <span class="block font-bold">{{ entry.scan.date }}</span>
          <span class="block text-xs text-white/50">{{ entry.scan.time }}</span>
        </SFTableCell>
      </template>
      <SFTableCell class="truncate">
        <span v-for="tag in entry.tags" :key="tag" class="mr-1 rounded px-2.5 py-1 text-[13px] leading-tight font-bold" :style="getTagStyle(tag)">{{ tag }}</span>
      </SFTableCell>
    </SFTableRow>
  </SFTable>
  <div ref="sentinel-ref" />
</template>

<script setup lang="ts">
import { ref, toRef, useTemplateRef } from 'vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import { useLocalize } from '@utils/localization'
import { getClassImageUrl } from '@utils/utils'
import { type RawEntity } from '~/data/types'
import { getTagStyle, useIncrementalList } from '~/pages/stats/stats'
import { type ScanEntry, type ScanEntryType, type ScanSelection } from '~/pages/tables/scans'

defineOptions({
  name: 'ScanEntriesTable'
})

const props = defineProps<{
  /**
   * Whether the rows are players or guilds
   */
  type: ScanEntryType
  /**
   * Shown players or guilds, newest scan first
   */
  entries: ScanEntry[]
  /**
   * Keys of the selected entries
   */
  selected: Set<string>
  /**
   * How many of the shown entries are selected
   */
  selection: ScanSelection
}>()

const emit = defineEmits<{
  /**
   * An entry's row or checkbox was clicked, range is true with Shift held
   */
  select: [key: string, range: boolean]
  /**
   * The header checkbox was clicked
   */
  'toggle-all': []
  /**
   * An entry was right-clicked
   */
  menu: [entity: RawEntity, event: MouseEvent]
}>()

const localize = useLocalize('tables.scans')

const shiftHeld = ref(false)

const { visibleItems } = useIncrementalList(toRef(props, 'entries'), 25, useTemplateRef('sentinel-ref'))
</script>
