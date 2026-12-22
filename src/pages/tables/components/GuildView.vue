<template>
  <div>
    <EntityHeader image="/res/backgrounds/guild.webp" :world="formatWorldName(group.Data.prefix)" :name="group.Name" :percent="percent" :identifier="props.identifier">
      <template #tile>
        <div class="flex size-[84px] shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-[radial-gradient(closest-side,rgb(150_84_40/0.75),rgb(34_16_9/0.92))]">
          <img src="/res/group.png" alt="" class="size-[68px] object-contain" />
        </div>
      </template>
      <template #details>
        <span class="text-sm leading-none font-bold text-[#f0c042] uppercase">{{ localize('guild_rank', { rank: group.Rank }) }}</span>
        <span class="text-xs leading-none text-muted">{{ localize('guild_honor', { honor: formatSpacedNumber(group.Honor) }) }}</span>
        <span class="text-xs leading-none text-muted">{{ localize('guild_members', { count: group.MembersTotal, max: MEMBERS_MAX }) }}</span>
      </template>
      <template #controls>
        <TableControls v-model:timestamp="source.timestamp" v-model:reference="source.reference" :workspace="workspace" :identifier="props.identifier" :options="timestampOptions" class="gap-3" @change="load">
          <template #buttons>
            <SFTooltip :content="localize.global('general.copy_simulator')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('general.copy_simulator')" :disabled="isCopying && 'loading'" @click="copyGuild">
                <SFIcon name="copy-solid" />
              </SFButton>
            </SFTooltip>
            <SFTooltip :content="localize('show_scans')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('show_scans')" @click="emit('show-scans', getScanSearch(group.Data))">
                <SFIcon name="box-archive" />
              </SFButton>
            </SFTooltip>
            <TableButtons :workspace="workspace" />
          </template>
        </TableControls>
      </template>
      <template #footer>
        <div class="flex items-center gap-5 pl-3">
          <SFTooltip v-for="value in values" :key="value.icon" :content="value.label">
            <span class="flex items-center gap-1.5">
              <img :src="`/res/guild/${value.icon}.webp`" :alt="value.label" class="size-5" />
              <span class="text-sm font-bold text-white">{{ value.value }}</span>
            </span>
          </SFTooltip>
        </div>
      </template>
    </EntityHeader>
    <TablePanel :workspace="workspace" :data="data" @open="emit('open', $event)" @show-scans="emit('show-scans', $event)" />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, shallowRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { isSelectable } from '@utils/components'
import { formatSpacedNumber, formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useSuccessToast } from '@utils/toasts'
import { copyJson, sum, useSubmit } from '@utils/utils'
import { DatabaseManager, type GroupHistory } from '~/data/database-manager'
import EntityHeader from '~/pages/tables/components/EntityHeader.vue'
import TableButtons from '~/pages/tables/components/TableButtons.vue'
import TableControls from '~/pages/tables/components/TableControls.vue'
import TablePanel from '~/pages/tables/components/TablePanel.vue'
import { getScanSearch } from '~/pages/tables/scans'
import { createEntries, getGuildSimulatorData, getTimestampOptions, type TableSource } from '~/pages/tables/sources'
import { useTableWorkspace } from '~/pages/tables/table-workspace'
import { type TableArray, type TableEntry } from '~/script/table'

type GuildValue = {
  icon: 'treasure' | 'instructor' | 'knights' | 'raids'
  label: string
  value: number
}

defineOptions({
  name: 'GuildView'
})

const props = defineProps<{
  /**
   * Identifier of the guild
   */
  identifier: string
}>()

const emit = defineEmits<{
  /**
   * A row was clicked
   */
  open: [entry: TableEntry]
  /**
   * Show scans was picked, with the search that finds the guild or player
   */
  'show-scans': [search: string]
}>()

const tableId = defineModel<string | null>('tableId', { required: true })

const localize = useLocalize('tables')

const MEMBERS_MAX = 50
const KNIGHTS_MAX = 1000
const RAIDS_MAX = 50
const MEMBER_SKILL_MAX = 500
const SKILL_PER_RAID = 10
const SKILL_MAX = MEMBER_SKILL_MAX + RAIDS_MAX * SKILL_PER_RAID

const history = DatabaseManager.getGroup(props.identifier) as GroupHistory

const timestampOptions = computed(() => getTimestampOptions('guild', props.identifier))

const latestTimestamp = timestampOptions.value.find(isSelectable)?.value ?? 0

const source = reactive<TableSource>({
  identifier: props.identifier,
  timestamp: latestTimestamp,
  reference: latestTimestamp
})

const data = shallowRef<TableArray>()

const workspace = useTableWorkspace('guild', () => props.identifier, tableId)

const group = computed(() => DatabaseManager.getGroup(props.identifier, source.timestamp) ?? history.Latest)

const treasure = computed(() => getGroupSkill(group.value.Treasures))
const instructor = computed(() => getGroupSkill(group.value.Instructors))

const percent = computed(() => {
  const parts = [group.value.MembersTotal / MEMBERS_MAX, group.value.TotalKnights / KNIGHTS_MAX, treasure.value / SKILL_MAX, instructor.value / SKILL_MAX, Math.min(group.value.Raid, RAIDS_MAX) / RAIDS_MAX]

  return (sum(parts) / parts.length) * 100
})

const values = computed((): GuildValue[] => [
  { icon: 'treasure', label: localize.global('stats.player.treasure'), value: treasure.value },
  { icon: 'instructor', label: localize.global('stats.player.instructor'), value: instructor.value },
  { icon: 'knights', label: localize.global('stats.player.knights'), value: group.value.TotalKnights },
  { icon: 'raids', label: localize('guild_raids'), value: group.value.Raid }
])

const { submit: copyGuild, isSubmitting: isCopying } = useSubmit(async function () {
  await copyJson(getGuildSimulatorData(props.identifier, source.timestamp))

  useSuccessToast(localize.global('general.copy'), localize('copy_guild_toast.message'))
})

load()

// Group skill as the game shows it: the members part stops at 500, every raid up to 50 adds 10
function getGroupSkill(levels: number[]) {
  return Math.min(sum(levels), MEMBER_SKILL_MAX) + Math.min(group.value.Raid, RAIDS_MAX) * SKILL_PER_RAID
}

function load() {
  data.value = createEntries('guild', source)
}
</script>
