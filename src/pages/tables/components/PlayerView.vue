<template>
  <div>
    <div class="sticky top-[50px] z-10 -mx-4 -mt-7 bg-[url(/res/backgrounds/arena.webp)] bg-cover bg-[center_35%]">
      <div class="pointer-events-none absolute inset-0 bg-linear-to-b from-page/25 via-page/60 to-page" />
      <div class="relative mx-auto flex h-27 max-w-[1632px] items-center gap-4 px-10">
        <div class="relative w-[84px] shrink-0 overflow-hidden rounded-md border border-line bg-[radial-gradient(closest-side,rgb(5_121_160/0.7),rgb(9_26_34/0.9))]">
          <CharacterRenderer :data="player" />
          <img :src="getClassImageUrl(player.Class)" :alt="localize.global(`general.class${player.Class}`)" class="absolute bottom-1 left-1 size-[22%]" />
        </div>
        <div class="min-w-0 text-shadow-[0_2px_6px_rgb(0_0_0/0.7)]">
          <div class="text-sm leading-none font-bold text-[#7fc8e0] uppercase">{{ formatWorldName(player.Data.prefix) }}</div>
          <SFHeading level="3" class="mt-1 truncate leading-tight">{{ player.Name }}</SFHeading>
          <div class="mt-2 flex items-baseline gap-2.5">
            <PlayerDetailValue :value="localize.global('stats.player.level', { level: player.Level })" :read="(scan) => scan.Level" :title="localize.global('general.level')" class="text-sm leading-none font-bold text-[#f0c042] uppercase" />
            <span class="text-xs leading-none text-muted">{{ localize.global('stats.player.xp', { xp: formatSpacedNumber(player.XP), next: formatSpacedNumber(player.XPNext) }) }}</span>
          </div>
          <SFProgress :percent="player.XPNext ? (player.XP / player.XPNext) * 100 : 100" class="mt-1.5 w-80" />
        </div>
        <TablePicker v-if="tab === 'table'" :workspace="workspace" :identifier="props.identifier" class="ml-auto w-125 shrink-0" />
        <ScanSelects v-else-if="timestampOptions.length > 1" v-model:timestamp="timestamp" v-model:reference="reference" :options="timestampOptions" class="mt-7 ml-auto shrink-0 self-start" />
      </div>
      <div class="relative border-b border-line">
        <div class="mx-auto flex h-9 max-w-[1632px] items-center px-10">
          <SFTabs v-model="tab" :options="tabs" class="gap-3!" />
          <span class="ml-auto truncate pl-4 text-xs text-muted">{{ DatabaseManager.getLinkedIdentifiers(props.identifier).join(' / ') }}</span>
        </div>
      </div>
    </div>
    <TablePanel v-if="tab === 'table'" :workspace="workspace" :data="data" @open="showScan" />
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
import SFHeading from '@library/SFHeading.vue'
import SFProgress from '@library/SFProgress.vue'
import SFTabs from '@library/SFTabs.vue'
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
import ScanSelects from '~/pages/tables/components/ScanSelects.vue'
import TablePanel from '~/pages/tables/components/TablePanel.vue'
import TablePicker from '~/pages/tables/components/TablePicker.vue'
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

const tableModel = defineModel<string | null>('table', { required: true })
const tabModel = defineModel<string | null>('tab', { required: true })

const localize = useLocalize('tables')

const history = DatabaseManager.getPlayer(props.identifier) as PlayerHistory

const timestampOptions = history.List.map((entry): SelectOption<number> => ({ value: entry.Timestamp, label: formatDate(entry.Timestamp) }))

const data = createEntries('player', { identifier: props.identifier, timestamp: 0, reference: 0 })

const timestamp = ref(history.LatestTimestamp)
const reference = ref(history.LatestTimestamp)

const workspace = useTableWorkspace('player', () => props.identifier, tableModel)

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
