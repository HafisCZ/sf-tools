<template>
  <Page width="100%">
    <template #nav-left>
      <a
        v-for="item in NAV_ITEMS"
        :key="item.view"
        :href="getHref({ view: item.view, id: null, tableId: null, tab: null })"
        class="-mb-px flex h-[50px] items-center gap-2 border-b-2 px-3.5 font-bold transition outline-none focus-visible:bg-surface-hover"
        :class="activeNav === item.view ? 'border-accent text-white' : 'border-transparent text-muted hover:text-white'"
        :aria-current="activeNav === item.view ? 'page' : undefined"
        @click.prevent="openNavigation(item.view)"
      >
        <SFIcon :name="item.icon" />
        {{ localize(`views.${item.view}`) }}
      </a>
    </template>

    <div v-if="loaded" class="relative isolate pt-2">
      <KeepAlive :include="['ListView', 'GuildView', 'PlayerView', 'ScansView']" :max="6">
        <ListView v-if="route.view === 'guilds' || route.view === 'players'" :key="viewKey" v-model:table-id="tableId" :type="route.view" @open="openEntry" @show-scans="showScans" />
        <GuildView v-else-if="route.view === 'guild' && route.id" :key="viewKey" v-model:table-id="tableId" :identifier="route.id" @open="openEntry" @show-scans="showScans" />
        <PlayerView v-else-if="route.view === 'player' && route.id" :key="viewKey" v-model:table-id="tableId" v-model:tab="tab" :identifier="route.id" @show-scans="showScans" />
        <TableEditorView v-else-if="route.view === 'edit' && route.id" :id="route.id" :key="route.id" @close="navigate({ view: 'tables', id: null, tableId: null, tab: null })" />
        <ScansView v-else-if="route.view === 'scans'" :key="viewKey" v-model:tab="tab" :search="scanSearch" @change="refreshLists" @show-scans="showScans" />
        <TablesGallery v-else @edit="(id) => navigate({ view: 'edit', id, tableId: null, tab: null })" />
      </KeepAlive>
    </div>
  </Page>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import SFIcon from '@library/SFIcon.vue'
import { type IconName } from '@utils/icons'
import { useLoader } from '@utils/loader'
import { useLocalize } from '@utils/localization'
import { DatabaseManager } from '~/data/database-manager'
import Page from '~/pages/Page.vue'
import GuildView from '~/pages/tables/components/GuildView.vue'
import ListView from '~/pages/tables/components/ListView.vue'
import PlayerView from '~/pages/tables/components/PlayerView.vue'
import ScansView from '~/pages/tables/components/ScansView.vue'
import TableEditorView from '~/pages/tables/components/TableEditorView.vue'
import TablesGallery from '~/pages/tables/components/TablesGallery.vue'
import { loadExample } from '~/pages/tables/sources'
import { useTableStore } from '~/pages/tables/table-store'
import { type TableEntry } from '~/script/table'

type TablesView = 'guilds' | 'players' | 'tables' | 'scans' | 'guild' | 'player' | 'edit'

type TablesNavigation = 'guilds' | 'players' | 'tables' | 'scans'

type TablesList = 'guilds' | 'players' | 'scans'

type ListState = {
  /**
   * Counts up when the list starts over
   */
  reset: number
  /**
   * Table the list was left with
   */
  tableId: string | null
}

type TablesRoute = {
  view: TablesView
  id: string | null
  /**
   * Open table, the table parameter of the address
   */
  tableId: string | null
  /**
   * Open tab of the player page or the scans
   */
  tab: string | null
}

type NavItem = {
  view: TablesNavigation
  icon: IconName
}

defineOptions({
  name: 'TablesPage'
})

const localize = useLocalize('tables')
const loader = useLoader()
const store = useTableStore()

const NAV_ITEMS: NavItem[] = [
  { view: 'guilds', icon: 'user-group' },
  { view: 'players', icon: 'user' },
  { view: 'tables', icon: 'table' },
  { view: 'scans', icon: 'box-archive' }
]

const VIEWS: TablesView[] = ['guilds', 'players', 'tables', 'scans', 'guild', 'player', 'edit']

const loaded = ref(false)
const route = ref<TablesRoute>(readRoute())
const historyEntry = ref(readHistoryEntry())

const lists = reactive<Record<TablesList, ListState>>({
  guilds: {
    reset: 0,
    tableId: null
  },
  players: {
    reset: 0,
    tableId: null
  },
  scans: {
    reset: 0,
    tableId: null
  }
})

const scanSearch = ref('')

const scrolls = new Map<string, number>()

let lastHistoryEntry = historyEntry.value

const viewKey = computed(() => {
  const value = route.value

  switch (value.view) {
    case 'guilds':
    case 'players':
    case 'scans':
      return `${value.view}:${lists[value.view].reset}`
    case 'guild':
    case 'player':
      return `${value.view}:${value.id}:${historyEntry.value}`
    default:
      return undefined
  }
})

const activeNav = computed((): TablesNavigation => {
  switch (route.value.view) {
    case 'guild':
      return 'guilds'
    case 'player':
      return 'players'
    case 'edit':
      return 'tables'
    default:
      return route.value.view
  }
})

const tableId = computed({
  get: () => route.value.tableId,
  set: (value: string | null) => {
    route.value = { ...route.value, tableId: value }

    if (route.value.view === 'guilds' || route.value.view === 'players') {
      lists[route.value.view].tableId = value
    }

    writeRoute(route.value, true)
  }
})

const tab = computed({
  get: () => route.value.tab,
  set: (value: string | null) => {
    route.value = { ...route.value, tab: value }

    writeRoute(route.value, false)
  }
})

onMounted(async () => {
  window.history.scrollRestoration = 'manual'
  window.addEventListener('popstate', followHistory)

  loader.start()

  try {
    await Promise.all([DatabaseManager.load(), loadExample(), store.load()])
  } finally {
    loader.stop()
  }

  route.value = resolveRoute(route.value)
  loaded.value = true

  if (route.value.view === 'guilds' || route.value.view === 'players') {
    lists[route.value.view].tableId = route.value.tableId
  }

  writeRoute(route.value, true)
})

onBeforeUnmount(() => {
  window.history.scrollRestoration = 'auto'
  window.removeEventListener('popstate', followHistory)
})

function readHistoryEntry() {
  const state = window.history.state as { entry?: number } | null

  return state?.entry ?? 0
}

function readRoute(): TablesRoute {
  const params = new URLSearchParams(window.location.search)
  const view = params.get('view') as TablesView | null

  return {
    view: view !== null && VIEWS.includes(view) ? view : 'guilds',
    id: params.get('id'),
    tableId: params.get('table'),
    tab: params.get('tab')
  }
}

function resolveRoute(value: TablesRoute): TablesRoute {
  switch (value.view) {
    case 'guild':
      return value.id && DatabaseManager.getGroup(value.id) ? value : { view: 'guilds', id: null, tableId: null, tab: null }
    case 'player':
      return value.id && DatabaseManager.getPlayer(value.id) ? value : { view: 'players', id: null, tableId: null, tab: null }
    case 'scans':
      return { ...value, id: null }
    case 'edit':
      return value.id && store.getTable(value.id) ? value : { view: 'tables', id: null, tableId: null, tab: null }
    default:
      return { ...value, id: null, tab: null }
  }
}

function getHref(value: TablesRoute) {
  const url = new URL(window.location.href)

  url.searchParams.delete('view')
  url.searchParams.delete('id')
  url.searchParams.delete('table')
  url.searchParams.delete('tab')

  if (value.view !== 'guilds') {
    url.searchParams.set('view', value.view)
  }

  if (value.id) {
    url.searchParams.set('id', value.id)
  }

  if (value.tableId) {
    url.searchParams.set('table', value.tableId)
  }

  if (value.tab) {
    url.searchParams.set('tab', value.tab)
  }

  return url.toString()
}

function writeRoute(value: TablesRoute, replace: boolean) {
  const href = getHref(value)

  if (replace) {
    window.history.replaceState(window.history.state, '', href)
  } else if (href !== window.location.href) {
    historyEntry.value = ++lastHistoryEntry

    window.history.pushState(
      {
        entry: historyEntry.value
      },
      '',
      href
    )
  }
}

function rememberScroll() {
  if (viewKey.value) {
    scrolls.set(viewKey.value, window.scrollY)
  }
}

async function restoreScroll() {
  await nextTick()

  window.scrollTo(0, (viewKey.value && scrolls.get(viewKey.value)) || 0)
}

async function navigate(value: TablesRoute) {
  rememberScroll()

  route.value = resolveRoute(value)

  writeRoute(route.value, false)

  await restoreScroll()
}

async function followHistory() {
  rememberScroll()

  historyEntry.value = readHistoryEntry()
  route.value = resolveRoute(readRoute())

  if (route.value.view === 'guilds' || route.value.view === 'players') {
    lists[route.value.view].tableId = route.value.tableId
  }

  await restoreScroll()
}

function refreshLists() {
  scrolls.clear()

  lists.guilds.reset++
  lists.players.reset++
}

async function openNavigation(view: TablesNavigation) {
  if (view === 'tables') {
    await navigate({ view, id: null, tableId: null, tab: null })
  } else if (route.value.view === view) {
    scrolls.delete(`${view}:${lists[view].reset}`)

    if (view === 'scans') {
      scanSearch.value = ''
    }

    lists[view].reset++
    lists[view].tableId = null

    await navigate({ view, id: null, tableId: null, tab: null })
  } else {
    await navigate({ view, id: null, tableId: lists[view].tableId, tab: null })
  }
}

async function showScans(search: string) {
  scanSearch.value = search
  lists.scans.reset++

  await navigate({ view: 'scans', id: null, tableId: null, tab: null })
}

function openEntry(entry: TableEntry) {
  const identifier = entry.current.LinkId

  switch (route.value.view) {
    case 'guilds':
      navigate({ view: 'guild', id: identifier, tableId: null, tab: null })
      break
    case 'players':
    case 'guild':
      navigate({ view: 'player', id: identifier, tableId: null, tab: null })
      break
  }
}
</script>
