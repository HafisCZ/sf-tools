<template>
  <div>
    <div class="sticky top-[50px] z-10 -mx-4 -mt-7 bg-page bg-cover px-4 py-7 shadow-[inset_0_-1px_0_var(--color-line)]" :style="{ backgroundImage: `${HEADER_SHADE}, url(res/backgrounds/${props.type === 'players' ? 'arena' : 'guild'}.webp)`, backgroundPosition: '50% 35%' }">
      <div class="flex justify-between gap-6 px-6" :style="{ maxWidth: '1600px', marginInline: 'auto' }">
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <FilterInput v-model="filter" :placeholder="localize.global(`stats.filters.types.${props.type === 'players' ? 'players' : 'groups'}`)" :language="language" class="max-w-160" @change="load" />
          <div class="flex h-9.5 items-center gap-1">
            <SFTooltip v-for="toggle in toggles" :key="toggle.option" :content="toggle.label">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="toggle.label" :aria-pressed="switches[toggle.option]" :class="{ 'text-accent!': switches[toggle.option] }" @click="switchOption(toggle.option)">
                <SFIcon :name="toggle.icon" />
              </SFButton>
            </SFTooltip>
            <span v-if="workspace.table.value && !workspace.editing.value" class="mx-1.5 h-5 w-px bg-line" />
            <TableActions :workspace="workspace" />
          </div>
        </div>
        <TableControls v-model:timestamp="source.timestamp" v-model:reference="source.reference" :workspace="workspace" :options="timestampOptions" class="gap-3" @change="load" />
      </div>
    </div>
    <TablePanel :workspace="workspace" :data="data" :query="query" @open="emit('open', $event)" />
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
import TableActions from '~/pages/tables/components/TableActions.vue'
import TableControls from '~/pages/tables/components/TableControls.vue'
import TablePanel from '~/pages/tables/components/TablePanel.vue'
import { createEntries, getTimestampOptions, type TableSource } from '~/pages/tables/sources'
import { useTableWorkspace } from '~/pages/tables/table-workspace'
import { ExpressionScope, type Expression } from '~/script/expression'
import { matchesQuery, parseQuery, type QueryOptionName } from '~/script/query'
import { type TableArray, type TableEntry } from '~/script/table'
import { type TableQuery } from '~/xun/renderer/renderer'

type ListOption = 'players_hidden' | 'players_other' | 'groups_hidden' | 'groups_other' | 'groups_empty'

type ListToggle = {
  option: ListOption
  icon: IconName
  label: string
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
}>()

const table = defineModel<string | null>('table', { required: true })

const localize = useLocalize('tables')

const HEADER_SHADE = 'linear-gradient(0deg, var(--color-page) 0%, transparent 70%), linear-gradient(90deg, color-mix(in srgb, var(--color-page) 80%, transparent) 0%, color-mix(in srgb, var(--color-page) 55%, transparent) 50%, color-mix(in srgb, var(--color-page) 40%, transparent))'

const workspace = useTableWorkspace(() => props.type, undefined, table)

const QUERY_OPTIONS: QueryOptionName[] = ['sort', 'first', 'latest', 'hidden', 'own', 'others', 'all']

const language = { ...(props.type === 'players' ? createPlayerQueryLanguage(true) : createGroupQueryLanguage(true)), options: QUERY_OPTIONS }

const toggles = computed((): ListToggle[] =>
  props.type === 'players'
    ? [
        { option: 'players_hidden', icon: 'eye-low-vision', label: localize.global('stats.players.hidden') },
        { option: 'players_other', icon: 'circle-user', label: localize.global('stats.players.other') }
      ]
    : [
        { option: 'groups_hidden', icon: 'eye-low-vision', label: localize.global('stats.guilds.hidden') },
        { option: 'groups_other', icon: 'circle-user', label: localize.global('stats.guilds.other') },
        { option: 'groups_empty', icon: 'eraser', label: localize.global('stats.guilds.empty') }
      ]
)

const timestampOptions = getTimestampOptions(props.type, '')
const latest = timestampOptions.find(isSelectable)?.value ?? 0

const source = reactive<TableSource>({
  identifier: '',
  timestamp: latest,
  reference: latest
})

const switches = reactive<Record<ListOption, boolean>>({
  players_hidden: Site.options.players_hidden,
  players_other: Site.options.players_other,
  groups_hidden: Site.options.groups_hidden,
  groups_other: Site.options.groups_other,
  groups_empty: Site.options.groups_empty
})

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
    hidden: (props.type === 'players' ? switches.players_hidden : switches.groups_hidden) || !!options.hidden,
    others: (props.type === 'players' ? switches.players_other : switches.groups_other) || !!options.others,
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

function switchOption(option: ListOption) {
  switches[option] = !switches[option]
  Site.options[option] = switches[option]

  load()
}
</script>
