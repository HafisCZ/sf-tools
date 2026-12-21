<template>
  <div>
    <ListHeader image="/res/backgrounds/registration.webp">
      <div class="flex justify-between gap-6 max-md:flex-col max-md:gap-3">
        <div class="flex h-22 min-w-0 flex-col justify-center text-shadow-[0_2px_6px_rgb(0_0_0/0.7)] max-md:h-auto">
          <span class="truncate text-sm leading-none font-bold text-[#7fc8e0]">{{ scan.servers.join(', ') }}</span>
          <div class="mt-2 flex items-baseline gap-2.5 text-2xl leading-tight">
            <span class="font-bold text-white">{{ scan.date }}</span>
            <span class="text-muted">{{ scan.time }}</span>
          </div>
          <div class="mt-2 flex flex-wrap items-center gap-3 text-muted">
            <span>{{ getScanSummary(scan) }}</span>
            <span v-for="tag in scan.tags" :key="tag" class="rounded px-2.5 py-1 text-[13px] leading-tight font-bold text-shadow-none" :style="getTagStyle(tag)">{{ tag }}</span>
          </div>
        </div>
        <div class="flex h-9.5 shrink-0 items-center gap-1 self-end max-md:self-start">
          <SFTooltip :content="localize('tags')">
            <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('tags')" @click="tagPicked">
              <SFIcon name="tags" />
            </SFButton>
          </SFTooltip>
          <SFTooltip :content="localize('export')">
            <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('export')" @click="exportPicked">
              <SFIcon name="download" />
            </SFButton>
          </SFTooltip>
          <SFTooltip :content="localize('delete')">
            <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5 text-danger!" :aria-label="localize('delete')" :disabled="isDeleting && 'loading'" @click="deletePicked">
              <SFIcon name="trash-can" />
            </SFButton>
          </SFTooltip>
          <template v-if="picked.size > 0">
            <span class="mx-1.5 h-5 w-px bg-line-strong" />
            <span class="font-bold whitespace-nowrap text-white">{{ localize('selected', { items: countItems('entry', picked.size) }) }}</span>
            <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5 text-muted!" :aria-label="localize('clear_selection')" @click="clearPicked">
              <SFIcon name="xmark" />
            </SFButton>
          </template>
        </div>
      </div>
    </ListHeader>
    <div class="mt-3 flex items-start justify-center gap-4 max-md:flex-col">
      <SFTable v-if="guilds.length > 0" dense fixed class="w-90 max-w-full shrink-0 max-md:w-full">
        <template #header>
          <SFTableRow>
            <SFTableHeader class="w-14">
              <div class="flex justify-center">
                <SFCheckbox :model-value="getSelection(guilds) === 'all'" :indeterminate="getSelection(guilds) === 'some'" :aria-label="localize('select_all')" @update:model-value="pickAll(guilds)" />
              </div>
            </SFTableHeader>
            <SFTableHeader class="w-15" />
            <SFTableHeader>{{ localize('guild') }}</SFTableHeader>
          </SFTableRow>
        </template>
        <SFTableRow v-for="guild in guilds" :key="guild.key" class="cursor-pointer" :class="picked.has(guild.key) ? 'bg-tint-strong' : 'hover:bg-tint'" @click="pick(guild)" @contextmenu.prevent="openMenu(guild.data, $event)">
          <SFTableCell @click.stop>
            <div class="flex justify-center">
              <SFCheckbox :model-value="picked.has(guild.key)" :aria-label="guild.name" @update:model-value="pick(guild)" />
            </div>
          </SFTableCell>
          <SFTableCell>
            <img src="/res/group.png" alt="" class="block size-7.5 object-contain" />
          </SFTableCell>
          <SFTableCell class="truncate">
            <span class="block truncate font-bold">{{ guild.name }}</span>
            <span class="block text-xs text-white/50">{{ guild.server }}</span>
          </SFTableCell>
        </SFTableRow>
      </SFTable>
      <SFTable v-if="players.length > 0" dense fixed class="w-210 max-w-full max-md:w-full [&>table]:min-w-190">
        <template #header>
          <SFTableRow>
            <SFTableHeader class="w-14">
              <div class="flex justify-center">
                <SFCheckbox :model-value="getSelection(players) === 'all'" :indeterminate="getSelection(players) === 'some'" :aria-label="localize('select_all')" @update:model-value="pickAll(players)" />
              </div>
            </SFTableHeader>
            <SFTableHeader class="w-15" />
            <SFTableHeader>{{ localize('player') }}</SFTableHeader>
            <SFTableHeader align="right" class="w-22.5">{{ localize('level') }}</SFTableHeader>
            <SFTableHeader class="w-47.5 pl-9!">{{ localize('class') }}</SFTableHeader>
            <SFTableHeader class="w-47.5">{{ localize('guild') }}</SFTableHeader>
          </SFTableRow>
        </template>
        <SFTableRow v-for="player in players" :key="player.key" class="cursor-pointer" :class="picked.has(player.key) ? 'bg-tint-strong' : 'hover:bg-tint'" @click="pick(player)" @contextmenu.prevent="openMenu(player.data, $event)">
          <SFTableCell @click.stop>
            <div class="flex justify-center">
              <SFCheckbox :model-value="picked.has(player.key)" :aria-label="player.name" @update:model-value="pick(player)" />
            </div>
          </SFTableCell>
          <SFTableCell>
            <img :src="player.image" alt="" class="block size-7.5 object-contain" />
          </SFTableCell>
          <SFTableCell class="truncate">
            <span class="block truncate font-bold">{{ player.name }}</span>
            <span class="block text-xs text-white/50">{{ player.server }}</span>
          </SFTableCell>
          <SFTableCell align="right">{{ player.level }}</SFTableCell>
          <SFTableCell class="truncate pl-9!">{{ player.className }}</SFTableCell>
          <SFTableCell class="truncate">{{ player.guild }}</SFTableCell>
        </SFTableRow>
      </SFTable>
    </div>
    <EntityMenu ref="menu-ref" @scans="emit('scans', $event)" />
  </div>
</template>

<script setup lang="ts">
import { computed, onActivated, shallowRef, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { formatPrefix } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { getClassImageUrl, sortDescending, useSubmit } from '@utils/utils'
import { DatabaseManager } from '~/data/database-manager'
import { type RawEntity } from '~/data/types'
import { getTagStyle } from '~/pages/stats/stats'
import EntityMenu from '~/pages/tables/components/EntityMenu.vue'
import ListHeader from '~/pages/tables/components/ListHeader.vue'
import { countItems, createScan, deleteEntries, exportEntries, getEntityKey, getScanEntities, getScanSummary, tagEntries } from '~/pages/tables/scans'

type ScanEntry = {
  key: string
  data: RawEntity
  name: string
  server: string
}

type ScanPlayer = ScanEntry & {
  image: string
  level: number
  className: string
  guild: string
}

defineOptions({
  name: 'ScanView'
})

const props = defineProps<{
  /**
   * Timestamp of the scan
   */
  timestamp: number
}>()

const emit = defineEmits<{
  /**
   * Guilds or players of the scan were changed or removed
   */
  change: []
  /**
   * Nothing is left of the scan
   */
  close: []
  /**
   * Show scans was picked in a row's menu, with the search that finds the guild or player
   */
  scans: [search: string]
}>()

const localize = useLocalize('tables.scans')

const menu = useTemplateRef('menu-ref')

const scan = shallowRef(createScan(props.timestamp))
const picked = shallowRef(new Map<string, RawEntity>())

const guilds = computed((): ScanEntry[] =>
  scan.value.groups.map((group) => ({
    key: getEntityKey(group),
    data: group,
    name: group.name,
    server: formatPrefix(group.prefix)
  }))
)

const players = computed((): ScanPlayer[] => {
  const models = scan.value.players.map((player) => DatabaseManager.getPlayer(DatabaseManager.getLink(player.identifier) as string, player.timestamp)).filter((player) => player !== undefined)

  return sortDescending(models, (player) => player.Level).map((player) => ({
    key: getEntityKey(player.Data),
    data: player.Data,
    name: player.Name,
    server: formatPrefix(player.Data.prefix),
    image: getClassImageUrl(player.Class),
    level: player.Level,
    className: localize.global(`general.class${player.Class}`),
    guild: player.hasGuild() ? (player.Group.Name ?? '') : ''
  }))
})

const { submit: deletePicked, isSubmitting: isDeleting } = useSubmit(async function () {
  const instances = Array.from(picked.value.values())

  if (await deleteEntries(instances.length > 0 ? [] : [props.timestamp], instances)) {
    reload()
  }
})

onActivated(() => {
  scan.value = createScan(props.timestamp)
})

function getSelection(entries: ScanEntry[]) {
  const count = entries.filter((entry) => picked.value.has(entry.key)).length
  if (count === 0) return 'none'

  return count === entries.length ? 'all' : 'some'
}

function pick(entry: ScanEntry) {
  const entities = new Map(picked.value)

  if (!entities.delete(entry.key)) {
    entities.set(entry.key, entry.data)
  }

  picked.value = entities
}

function pickAll(entries: ScanEntry[]) {
  const entities = new Map(picked.value)
  const all = entries.every((entry) => entities.has(entry.key))

  for (const entry of entries) {
    if (all) {
      entities.delete(entry.key)
    } else {
      entities.set(entry.key, entry.data)
    }
  }

  picked.value = entities
}

function clearPicked() {
  picked.value = new Map()
}

function openMenu(entity: RawEntity, event: MouseEvent) {
  menu.value?.open(entity, {
    top: event.clientY,
    bottom: event.clientY,
    left: event.clientX,
    right: event.clientX
  })
}

function reload() {
  scan.value = createScan(props.timestamp)
  picked.value = new Map()

  emit('change')

  if (getScanEntities(scan.value).length === 0) {
    emit('close')
  }
}

function tagPicked() {
  tagEntries([props.timestamp], Array.from(picked.value.values()), reload)
}

function exportPicked() {
  exportEntries(picked.value.size > 0 ? Array.from(picked.value.values()) : getScanEntities(scan.value), picked.value.size > 0)
}
</script>
