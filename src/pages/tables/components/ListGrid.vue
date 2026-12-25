<template>
  <div class="mx-auto max-w-400 px-6 pt-7 pb-14">
    <ul class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      <li v-for="entry in visibleItems" :key="entry.current.LinkId" @contextmenu.prevent="openMenu(entry, $event)">
        <CharacterTile v-if="props.type === 'players'" :name="entry.current.Name" :level="entry.current.Level" :character-class="entry.current.Class" :world="formatWorldName(entry.current.Data.prefix)" :portrait="entry.current" hoverable @click="emit('open', entry)" />
        <GuildTile v-else :name="entry.current.Name" :world="formatWorldName(entry.current.Data.prefix)" :coat-of-arms="entry.current.Data" @click="emit('open', entry)" />
        <div class="mt-1 flex justify-between gap-2 px-1 text-xs leading-4 text-muted max-sm:flex-col max-sm:gap-0">
          <span class="truncate">{{ getCaption(entry.current) }}</span>
          <span class="shrink-0 tabular-nums">{{ formatDate(entry.current.Timestamp) }}</span>
        </div>
      </li>
    </ul>
    <div ref="sentinel-ref" />
    <EntityMenu ref="menu-ref" show-copy @show-scans="emit('show-scans', $event)" />
  </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { formatDate, formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import CharacterTile from '~/components/CharacterTile.vue'
import GuildTile from '~/components/GuildTile.vue'
import { useIncrementalList } from '~/pages/stats/stats'
import EntityMenu from '~/pages/tables/components/EntityMenu.vue'
import { type ScriptEntity } from '~/script/script'
import { type TableArray, type TableEntry } from '~/script/table'
import { orderEntries, type TableQuery } from '~/xun/renderer/renderer'

defineOptions({
  name: 'ListGrid'
})

const props = defineProps<{
  /**
   * List the grid shows
   */
  type: 'players' | 'guilds'
  /**
   * Rows of the list, one tile each
   */
  data?: TableArray
  /**
   * Sort and limit from the search
   */
  query?: TableQuery | null
}>()

const emit = defineEmits<{
  /**
   * A tile was clicked
   */
  open: [entry: TableEntry]
  /**
   * Show scans was picked in a tile's menu, with the search that finds the guild or player
   */
  'show-scans': [search: string]
}>()

const localize = useLocalize('tables')

const menu = useTemplateRef('menu-ref')

const entries = computed(() => {
  const limit = props.query?.limit ?? null
  const sorted = orderEntries(
    props.data ?? [],
    props.query?.order ?? {
      value: (entry) => (props.type === 'players' ? entry.current.Level : entry.current.Honor),
      descending: true
    }
  )

  return limit === null ? sorted : sorted.slice(0, Math.max(0, limit))
})

const { visibleItems } = useIncrementalList(entries, 42, useTemplateRef('sentinel-ref'))

const MEMBERS_MAX = 50

function getCaption(entity: ScriptEntity) {
  if (props.type === 'guilds') {
    return localize('guild_members', {
      count: entity.MembersTotal,
      max: MEMBERS_MAX
    })
  }

  return entity.hasGuild() ? entity.Group.Name : ''
}

function openMenu(entry: TableEntry, event: MouseEvent) {
  menu.value?.open(entry.current.Data, {
    top: event.clientY,
    bottom: event.clientY,
    left: event.clientX,
    right: event.clientX
  })
}
</script>
