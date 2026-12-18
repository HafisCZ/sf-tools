<template>
  <Page width="100%">
    <template #nav-left>
      <a
        v-for="item in NAV_ITEMS"
        :key="item.view"
        :href="getHref({ view: item.view, id: null, table: null, tab: null })"
        class="-mb-px flex h-[50px] items-center gap-2 border-b-2 px-3.5 font-bold transition outline-none focus-visible:bg-surface-hover"
        :class="activeNav === item.view ? 'border-accent text-white' : 'border-transparent text-muted hover:text-white'"
        :aria-current="activeNav === item.view ? 'page' : undefined"
        @click.prevent="navigate({ view: item.view, id: null, table: null, tab: null })"
      >
        <SFIcon :name="item.icon" />
        {{ localize(`views.${item.view}`) }}
      </a>
    </template>

    <div v-if="loaded" class="relative isolate pt-2">
      <ListView v-if="route.view === 'guilds' || route.view === 'players'" :key="route.view" v-model:table="table" :type="route.view" @open="openEntry" />
      <EntityView v-else-if="route.view === 'guild' && route.id" :key="`guild:${route.id}`" v-model:table="table" :identifier="route.id" @open="openEntry" />
      <PlayerView v-else-if="route.view === 'player' && route.id" :key="`player:${route.id}`" v-model:table="table" v-model:tab="tab" :identifier="route.id" />
      <TableEditorView v-else-if="route.view === 'edit' && route.id" :id="route.id" :key="route.id" @close="navigate({ view: 'tables', id: null, table: null, tab: null })" />
      <TablesGallery v-else @edit="(id) => navigate({ view: 'edit', id, table: null, tab: null })" />
    </div>
  </Page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import SFIcon from '@library/SFIcon.vue'
import { type IconName } from '@utils/icons'
import { useLoader } from '@utils/loader'
import { useLocalize } from '@utils/localization'
import { DatabaseManager } from '~/data/database-manager'
import Page from '~/pages/Page.vue'
import EntityView from '~/pages/tables/components/EntityView.vue'
import ListView from '~/pages/tables/components/ListView.vue'
import PlayerView from '~/pages/tables/components/PlayerView.vue'
import TableEditorView from '~/pages/tables/components/TableEditorView.vue'
import TablesGallery from '~/pages/tables/components/TablesGallery.vue'
import { loadExample } from '~/pages/tables/sources'
import { useTableStore } from '~/pages/tables/table-store'
import { type TableEntry } from '~/script/table'

type TablesView = 'guilds' | 'players' | 'tables' | 'guild' | 'player' | 'edit'

type TablesNavigation = 'guilds' | 'players' | 'tables'

type TablesRoute = {
  view: TablesView
  id: string | null
  table: string | null
  /**
   * Open tab of the player page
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
  { view: 'tables', icon: 'table' }
]

const VIEWS: TablesView[] = ['guilds', 'players', 'tables', 'guild', 'player', 'edit']

const loaded = ref(false)
const route = ref<TablesRoute>(readRoute())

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

const table = computed({
  get: () => route.value.table,
  set: (value: string | null) => {
    route.value = { ...route.value, table: value }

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
  window.addEventListener('popstate', followHistory)

  loader.start()

  try {
    await Promise.all([DatabaseManager.load(), loadExample(), store.load()])
  } finally {
    loader.stop()
  }

  route.value = checkRoute(route.value)
  loaded.value = true

  writeRoute(route.value, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('popstate', followHistory)
})

function readRoute(): TablesRoute {
  const params = new URLSearchParams(window.location.search)
  const view = params.get('view') as TablesView | null

  return {
    view: view !== null && VIEWS.includes(view) ? view : 'guilds',
    id: params.get('id'),
    table: params.get('table'),
    tab: params.get('tab')
  }
}

function checkRoute(value: TablesRoute): TablesRoute {
  switch (value.view) {
    case 'guild':
      return value.id && DatabaseManager.getGroup(value.id) ? value : { view: 'guilds', id: null, table: null, tab: null }
    case 'player':
      return value.id && DatabaseManager.getPlayer(value.id) ? value : { view: 'players', id: null, table: null, tab: null }
    case 'edit':
      return value.id && store.getTable(value.id) ? value : { view: 'tables', id: null, table: null, tab: null }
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

  if (value.table) {
    url.searchParams.set('table', value.table)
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
    window.history.pushState(null, '', href)
  }
}

function navigate(value: TablesRoute) {
  route.value = checkRoute(value)

  writeRoute(route.value, false)
  window.scrollTo(0, 0)
}

function followHistory() {
  route.value = checkRoute(readRoute())
}

function openEntry(entry: TableEntry) {
  const identifier = entry.current.LinkId

  switch (route.value.view) {
    case 'guilds':
      navigate({ view: 'guild', id: identifier, table: null, tab: null })
      break
    case 'players':
    case 'guild':
      navigate({ view: 'player', id: identifier, table: null, tab: null })
      break
  }
}
</script>
