<template>
  <div>
    <EntityHeader image="/res/backgrounds/arena.webp" :world="formatWorldName(player.Data.prefix)" :name="player.Name" :percent="player.XPNext ? (player.XP / player.XPNext) * 100 : 100" :identifier="DatabaseManager.getLinkedIdentifiers(props.identifier).join(' / ')">
      <template #tile>
        <div class="relative w-[84px] shrink-0 overflow-hidden rounded-md border border-line bg-[radial-gradient(closest-side,rgb(5_121_160/0.7),rgb(9_26_34/0.9))]">
          <CharacterRenderer :data="player" />
          <img :src="getClassImageUrl(player.Class)" :alt="localize.global(`general.class${player.Class}`)" class="absolute bottom-1 left-1 size-[22%]" />
        </div>
      </template>
      <template #details>
        <PlayerDetailValue :value="localize.global('general.level_value', { level: player.Level })" :read="(scan) => scan.Level" :title="localize.global('general.level')" class="text-sm leading-none font-bold text-[#f0c042] uppercase" />
        <span class="text-xs leading-none text-muted">{{ localize.global('stats.player.xp', { xp: formatSpacedNumber(player.XP), next: formatSpacedNumber(player.XPNext) }) }}</span>
      </template>
      <template #controls>
        <TableControls v-model:timestamp="timestamp" v-model:reference="reference" :workspace="workspace" :identifier="props.identifier" :options="timestampOptions" :scan-disabled="tab === 'table'" :table-disabled="tab !== 'table'" class="gap-3">
          <template #buttons>
            <SFTooltip :content="localize('show_scans')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('show_scans')" @click="emit('show-scans', getScanSearch(player.Data))">
                <SFIcon name="box-archive" />
              </SFButton>
            </SFTooltip>
            <TableButtons :workspace="workspace" :disabled="tab !== 'table'" />
          </template>
        </TableControls>
      </template>
      <template #footer>
        <SFTabs v-model="tab" :options="tabs" class="gap-3!" />
      </template>
    </EntityHeader>
    <TablePanel v-if="tab === 'table'" :workspace="workspace" :data="data" @open="showScan" @show-scans="emit('show-scans', $event)" />
    <div v-else role="tabpanel" class="mx-auto max-w-[1280px] px-4 pt-7 pb-14">
      <PlayerDetailOverview v-if="tab === 'overview'" :player="player" :compare="compare" />
      <PlayerDetailAttributes v-else-if="tab === 'attributes'" :player="player" :compare="compare" />
      <PlayerDetailItems v-else-if="tab === 'items'" :player="player" />
      <PlayerDetailDeeds v-else-if="player.Deeds" :deeds="player.Deeds" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTabs from '@library/SFTabs.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { type SelectOption } from '@utils/components'
import { formatDate, formatSpacedNumber, formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { getClassImageUrl } from '@utils/utils'
import CharacterRenderer from '~/components/CharacterRenderer.vue'
import { type PlayerModel } from '~/core/models/player'
import { DatabaseManager, type PlayerHistory } from '~/data/database-manager'
import PlayerDetailAttributes from '~/pages/stats/components/PlayerDetailAttributes.vue'
import PlayerDetailDeeds from '~/pages/stats/components/PlayerDetailDeeds.vue'
import PlayerDetailItems from '~/pages/stats/components/PlayerDetailItems.vue'
import PlayerDetailOverview from '~/pages/stats/components/PlayerDetailOverview.vue'
import PlayerDetailValue from '~/pages/stats/components/PlayerDetailValue.vue'
import { getPlayerDetailHistory, PLAYER_DETAIL_KEY } from '~/pages/stats/stats'
import EntityHeader from '~/pages/tables/components/EntityHeader.vue'
import TableButtons from '~/pages/tables/components/TableButtons.vue'
import TableControls from '~/pages/tables/components/TableControls.vue'
import TablePanel from '~/pages/tables/components/TablePanel.vue'
import { getScanSearch } from '~/pages/tables/scans'
import { createEntries } from '~/pages/tables/sources'
import { useTableWorkspace } from '~/pages/tables/table-workspace'
import { type TableEntry } from '~/script/table'

type PlayerTab = 'overview' | 'attributes' | 'items' | 'deeds' | 'table'

defineOptions({
  name: 'PlayerView'
})

const props = defineProps<{
  /**
   * Identifier of the player
   */
  identifier: string
}>()

const emit = defineEmits<{
  /**
   * Show scans was picked, with the search that finds the player
   */
  'show-scans': [search: string]
}>()

const tableId = defineModel<string | null>('tableId', { required: true })
const tabModel = defineModel<string | null>('tab', { required: true })

const localize = useLocalize('tables')

const history = DatabaseManager.getPlayer(props.identifier) as PlayerHistory

const timestampOptions = history.List.map((entry): SelectOption<number> => ({ value: entry.Timestamp, label: formatDate(entry.Timestamp) }))

const data = createEntries('player', { identifier: props.identifier, timestamp: 0, reference: 0 })

const timestamp = ref(history.LatestTimestamp)
const reference = ref(history.LatestTimestamp)

const workspace = useTableWorkspace('player', () => props.identifier, tableId)

const player = computed(() => DatabaseManager.getPlayer(props.identifier, timestamp.value) as PlayerModel)
const compare = computed(() => DatabaseManager.getPlayer(props.identifier, reference.value) as PlayerModel)

const tabs = computed((): SelectOption<PlayerTab>[] => {
  const options: SelectOption<PlayerTab>[] = [
    { value: 'overview', label: localize.global('stats.player.tabs.overview') },
    { value: 'attributes', label: localize.global('stats.player.tabs.attributes') },
    { value: 'items', label: localize.global('stats.player.tabs.items') }
  ]

  if (player.value.Deeds) {
    options.push({ value: 'deeds', label: localize.global('stats.player.tabs.deeds') })
  }

  options.push({ value: 'table', label: localize('history') })

  return options
})

const tab = computed({
  get: (): PlayerTab => {
    const value = tabModel.value

    if (value === 'table' || value === 'attributes' || value === 'items' || (value === 'deeds' && player.value.Deeds)) {
      return value
    }

    return 'overview'
  },
  set: (value: PlayerTab) => {
    tabModel.value = value === 'overview' ? null : value
  }
})

provide(PLAYER_DETAIL_KEY, {
  get player() {
    return player.value
  },
  get compare() {
    return compare.value
  },
  getHistory: () => getPlayerDetailHistory(props.identifier, reference.value, timestamp.value)
})

function showScan(entry: TableEntry) {
  timestamp.value = entry.current.Timestamp
  reference.value = entry.current.Timestamp
  tab.value = 'overview'
}
</script>
