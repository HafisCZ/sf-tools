<template>
  <div>
    <ListHeader :image="`/res/backgrounds/${props.type === 'players' ? 'arena' : 'guild'}.webp`">
      <div class="flex justify-between gap-6">
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <FilterInput v-model="filter" :placeholder="localize.global(`stats.filters.types.${props.type === 'players' ? 'players' : 'groups'}`)" :language="language" class="max-w-160" @change="load" />
          <div class="flex h-9.5 items-center gap-1">
            <SFTooltip v-for="toggle in toggles" :key="toggle.option" :content="toggle.label">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="toggle.label" :aria-pressed="optionValues[toggle.option]" :class="{ 'text-accent!': optionValues[toggle.option] }" :disabled="toggle.disabled" @click="toggleOption(toggle.option)">
                <SFIcon :name="toggle.icon" />
              </SFButton>
            </SFTooltip>
            <span v-if="workspace.table.value && !workspace.editing.value" class="mx-1.5 h-5 w-px bg-line" />
            <TableButtons :workspace="workspace" :disabled="grid" />
          </div>
        </div>
        <TableControls v-model:timestamp="source.timestamp" v-model:reference="source.reference" :workspace="workspace" :options="timestampOptions" :table-disabled="grid" class="gap-3" @change="load" />
      </div>
    </ListHeader>
    <ListGrid v-if="grid" :type="props.type" :data="data" :query="query" @open="emit('open', $event)" @show-scans="emit('show-scans', $event)" />
    <TablePanel v-else :workspace="workspace" :data="data" :query="query" @open="emit('open', $event)" @show-scans="emit('show-scans', $event)" />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { isSelectable } from '@utils/components'
import { type IconName } from '@utils/icons'
import { useLocalize } from '@utils/localization'
import { type GroupModel } from '~/core/models/group'
import { type PlayerModel } from '~/core/models/player'
import { Site } from '~/core/site'
import FilterInput from '~/pages/stats/components/FilterInput.vue'
import { createGroupQueryLanguage, createGroupQueryTarget, createPlayerQueryLanguage, createPlayerQueryTarget } from '~/pages/stats/stats'
import ListGrid from '~/pages/tables/components/ListGrid.vue'
import ListHeader from '~/pages/tables/components/ListHeader.vue'
import TableButtons from '~/pages/tables/components/TableButtons.vue'
import TableControls from '~/pages/tables/components/TableControls.vue'
import TablePanel from '~/pages/tables/components/TablePanel.vue'
import { createEntries, getTimestampOptions, type TableSource } from '~/pages/tables/sources'
import { useTableWorkspace } from '~/pages/tables/table-workspace'
import { ExpressionScope, type Expression } from '~/script/expression'
import { matchesQuery, parseQuery, type QueryOptionName } from '~/script/query'
import { type TableArray, type TableEntry } from '~/script/table'
import { type TableQuery } from '~/xun/renderer/renderer'

type ListOption = 'players_other' | 'groups_other' | 'groups_empty' | 'players_grid' | 'groups_grid'

type ListToggle = {
  option: ListOption
  icon: IconName
  label: string
  disabled?: boolean
}

defineOptions({
  name: 'ListView'
})

const props = defineProps<{
  /**
   * List the page shows
   */
  type: 'players' | 'guilds'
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

const workspace = useTableWorkspace(() => props.type, undefined, tableId)

const QUERY_OPTIONS: QueryOptionName[] = ['sort', 'first', 'latest', 'own', 'others', 'all']

const language = { ...(props.type === 'players' ? createPlayerQueryLanguage(true) : createGroupQueryLanguage(true)), options: QUERY_OPTIONS }

const toggles = computed((): ListToggle[] =>
  props.type === 'players'
    ? [
        {
          option: 'players_other',
          icon: 'circle-user',
          label: localize.global('stats.players.other')
        },
        {
          option: 'players_grid',
          icon: 'table-cells',
          label: localize('show_grid'),
          disabled: workspace.editing.value
        }
      ]
    : [
        {
          option: 'groups_other',
          icon: 'circle-user',
          label: localize.global('stats.guilds.other')
        },
        {
          option: 'groups_empty',
          icon: 'eraser',
          label: localize.global('stats.guilds.empty')
        },
        {
          option: 'groups_grid',
          icon: 'table-cells',
          label: localize('show_grid'),
          disabled: workspace.editing.value
        }
      ]
)

const timestampOptions = getTimestampOptions(props.type, '')
const latestTimestamp = timestampOptions.find(isSelectable)?.value ?? 0

const source = reactive<TableSource>({
  identifier: '',
  timestamp: latestTimestamp,
  reference: latestTimestamp
})

const optionValues = reactive<Record<ListOption, boolean>>({
  players_other: Site.options.players_other,
  groups_other: Site.options.groups_other,
  groups_empty: Site.options.groups_empty,
  players_grid: Site.options.players_grid,
  groups_grid: Site.options.groups_grid
})

const grid = computed(() => optionValues[props.type === 'players' ? 'players_grid' : 'groups_grid'])

const filter = ref('')
const data = shallowRef<TableArray>()
const query = shallowRef<TableQuery | null>(null)

load()

function load() {
  const parsed = parseQuery(filter.value, language)
  const options = parsed.options
  const root = parsed.root
  const sort = options.sort

  data.value = createEntries(props.type, source, {
    others: (props.type === 'players' ? optionValues.players_other : optionValues.groups_other) || !!options.others,
    own: !!options.own,
    latest: !!options.latest,
    matches: (current, compare) => {
      const evaluate = (expression: Expression) => expression.eval(new ExpressionScope().with(current, compare))

      return matchesQuery(root, props.type === 'players' ? createPlayerQueryTarget(current as PlayerModel, evaluate) : createGroupQueryTarget(current as GroupModel, evaluate))
    }
  })

  query.value =
    sort || options.first
      ? {
          order: sort ? { value: (entry) => sort.expression.eval(new ExpressionScope().with(entry.current, entry.compare)), descending: sort.descending } : null,
          limit: options.first ?? null
        }
      : null
}

function toggleOption(option: ListOption) {
  optionValues[option] = !optionValues[option]
  Site.options[option] = optionValues[option]

  load()
}
</script>
