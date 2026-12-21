<template>
  <SFHeading level="3" class="border-b border-line pb-2">{{ localize('title') }}</SFHeading>

  <SFTabs v-model="tab" :options="tabOptions" stretch />

  <div class="relative max-sm:flex max-sm:min-h-44 max-sm:flex-1 max-sm:basis-0 max-sm:flex-col">
    <div v-if="loadingCount > 0" class="absolute inset-x-0 top-0 z-1 h-0.5 overflow-hidden rounded-full" role="progressbar" :aria-label="localize('loading')">
      <div class="h-full w-2/5 animate-loading-bar rounded-full bg-accent" />
    </div>

    <ul ref="list-ref" class="-mr-5 flex h-140 max-h-[55vh] flex-col gap-1 overflow-y-auto pr-5 max-sm:-mr-4 max-sm:h-auto max-sm:max-h-none max-sm:flex-1 max-sm:basis-0 max-sm:pr-4" @scroll.passive="loadOnScroll">
      <template v-if="tab === 'selected'">
        <li v-for="pick in visiblePicks" :key="`${pick.kind}-${pick.name}`" class="flex h-11 shrink-0 items-center gap-3 rounded border border-line bg-surface pr-1.5 pl-3">
          <img v-if="pick.kind === 'guilds'" :src="GUILD_ICON" alt="" class="size-8 shrink-0" />
          <img v-else-if="pick.characterClass" :src="getClassImageUrl(pick.characterClass)" alt="" class="size-8 shrink-0" />
          <img v-else src="/res/endpoint/mode_own.webp" alt="" class="size-8 shrink-0 opacity-60" />
          <span class="min-w-0 flex-1 truncate font-bold">{{ pick.name }}</span>
          <span class="shrink-0 text-right text-xs text-muted">{{ localize.global(SOURCE_KEYS[pick.source]) }}</span>
          <SFButton variant="ghost" size="sm" icon :aria-label="localize('remove', { name: pick.name })" @click="toggle(pick.kind, pick.name)">
            <SFIcon name="xmark" />
          </SFButton>
        </li>
        <li v-if="picks.length === 0" class="px-3 py-1.5 text-muted">{{ localize('empty') }}</li>
      </template>
      <template v-else>
        <li v-for="entry in lists[tab].entries" :key="entry.rank" :data-rank="entry.rank">
          <button
            type="button"
            class="flex h-11 w-full items-center gap-3 rounded border px-3 text-left outline-none focus-visible:outline-2 focus-visible:outline-accent enabled:cursor-pointer"
            :class="getRowClass(tab, entry)"
            :aria-pressed="isPicked(tab, entry.name)"
            :disabled="isOwnPlayer(tab, entry)"
            @click="toggle(tab, entry.name, entry.characterClass)"
          >
            <span class="w-10 shrink-0 text-muted">{{ entry.rank }}</span>
            <img :src="entry.characterClass ? getClassImageUrl(entry.characterClass) : GUILD_ICON" alt="" class="size-8 shrink-0" />
            <span class="min-w-0 flex-1 truncate font-bold" :class="isPicked(tab, entry.name) ? 'text-accent' : 'text-body'">{{ entry.name }}</span>
            <span class="w-24 shrink-0 text-right">
              <span v-if="tab === 'players'" class="mr-1.5 text-xs text-muted">{{ localize.global('general.level') }}</span>
              <span class="font-bold text-body">{{ entry.count }}</span>
            </span>
            <span class="flex w-4 shrink-0 justify-end">
              <SFIcon v-if="isPicked(tab, entry.name)" name="check" class="text-accent" />
            </span>
          </button>
        </li>
      </template>
    </ul>
  </div>

  <SFInput v-model="search" type="search" :aria-label="localize('search')" :placeholder="localize('search')" />

  <div class="grid grid-cols-2 gap-2">
    <SFButton block @click="emit('cancel')">
      {{ localize.global('dialog.shared.cancel') }}
    </SFButton>
    <SFButton variant="primary" block @click="confirm">
      {{ localize.global('dialog.shared.continue') }}
    </SFButton>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFTabs from '@library/SFTabs.vue'
import { type SelectOption } from '@utils/components'
import { type EndpointController, type EndpointOpenedCharacter, type EndpointHallOfFameEntry, type EndpointHallOfFameKind } from '@utils/endpoint'
import { useLocalize } from '@utils/localization'
import { useToast } from '@utils/toasts'
import { getClassImageUrl } from '@utils/utils'

defineOptions({
  name: 'EndpointHallOfFamePicker'
})

const props = defineProps<{
  /**
   * Endpoint with an open session, used to load the Hall of Fame
   */
  controller: EndpointController
  /**
   * Logged in character, the lists open at its own rank and guild
   */
  character: EndpointOpenedCharacter
  /**
   * Guild members that start out selected
   */
  members: string[]
  /**
   * Friends that start out selected
   */
  friends: string[]
}>()

const emit = defineEmits<{
  /**
   * Names of the picked players and guilds
   */
  confirm: [players: string[], guilds: string[]]
  cancel: []
}>()

type Tab = EndpointHallOfFameKind | 'selected'

type HallOfFameList = {
  entries: EndpointHallOfFameEntry[]
  isLoaded: boolean
  isAtStart: boolean
  isAtEnd: boolean
  target: number | string | null
  scrollTop: number
}

type PickSource = 'players' | 'guilds' | 'members' | 'friends'

type Pick = {
  kind: EndpointHallOfFameKind
  name: string
  source: PickSource
  characterClass?: CharacterClass
}

const GUILD_ICON = '/res/endpoint/mode_guild.webp'

const SOURCE_KEYS: Record<PickSource, string> = {
  players: 'endpoint.hall_of_fame.kind.players',
  guilds: 'endpoint.hall_of_fame.kind.guilds',
  members: 'endpoint.capture.guild',
  friends: 'endpoint.capture.friends'
}

const PAGE_SIZE = 25

const LOAD_DISTANCE = 120

const SEARCH_DELAY = 500

const localize = useLocalize('endpoint.hall_of_fame')

const tab = ref<Tab>('players')

const queries = reactive<Record<Tab, string>>({
  players: '',
  guilds: '',
  selected: ''
})

const search = computed({
  get: () => queries[tab.value],
  set: (value) => {
    queries[tab.value] = value
  }
})

const lists = reactive<Record<EndpointHallOfFameKind, HallOfFameList>>({
  players: createList(),
  guilds: createList()
})

const picks = ref<Pick[]>(createPicks())

const loadingCount = ref(0)

const listElement = useTemplateRef('list-ref')

// The endpoint answers one request at a time
let pendingRequest: Promise<unknown> = Promise.resolve()

let isLoadingMore = false

let searchTimeout: ReturnType<typeof setTimeout> | undefined

const visiblePicks = computed(() => {
  const query = queries.selected.trim().toLowerCase()

  return picks.value.filter((pick) => pick.name.toLowerCase().includes(query))
})

const tabOptions = computed<SelectOption<Tab>[]>(() => [
  { value: 'players', label: localize.global('general.players') },
  { value: 'guilds', label: localize.global('general.guilds') },
  { value: 'selected', label: localize('selected', { count: picks.value.length }) }
])

// Runs before the rows are swapped, so the list still has the previous tab's scroll position
watch(tab, async (value, previous) => {
  if (previous !== 'selected') {
    lists[previous].scrollTop = listElement.value?.scrollTop ?? 0
  }

  if (value === 'selected') return

  if (!lists[value].isLoaded) {
    await showStart(value)

    return
  }

  await nextTick()

  if (listElement.value) {
    listElement.value.scrollTop = lists[value].scrollTop
  }
})

watch(
  () => queries.players,
  (value) => scheduleSearch('players', value)
)

watch(
  () => queries.guilds,
  (value) => scheduleSearch('guilds', value)
)

onMounted(() => {
  void showStart('players')
})

onBeforeUnmount(() => {
  clearTimeout(searchTimeout)
})

function createList(): HallOfFameList {
  return { entries: [], isLoaded: false, isAtStart: false, isAtEnd: false, target: null, scrollTop: 0 }
}

function createPicks() {
  const created: Pick[] = props.members.map((name) => ({ kind: 'players', name, source: 'members' }))

  for (const name of props.friends) {
    if (!props.members.includes(name)) {
      created.push({ kind: 'players', name, source: 'friends' })
    }
  }

  return created
}

function getOwnName(kind: EndpointHallOfFameKind) {
  return kind === 'players' ? props.character.name : (props.character.group ?? '')
}

function isOwnPlayer(kind: EndpointHallOfFameKind, entry: EndpointHallOfFameEntry) {
  return kind === 'players' && entry.name === props.character.name
}

function isPicked(kind: EndpointHallOfFameKind, name: string) {
  return picks.value.some((pick) => pick.kind === kind && pick.name === name)
}

function getRowClass(kind: EndpointHallOfFameKind, entry: EndpointHallOfFameEntry) {
  if (isPicked(kind, entry.name)) return 'border-accent bg-accent-tint'
  if (entry.name === getOwnName(kind)) return 'border-line-strong bg-tint-strong'

  const target = lists[kind].target

  return entry.rank === target || entry.name.toLowerCase() === target ? 'border-line-strong bg-surface enabled:hover:bg-surface-hover' : 'border-line bg-surface enabled:hover:bg-surface-hover'
}

function toggle(kind: EndpointHallOfFameKind, name: string, characterClass?: CharacterClass) {
  if (isPicked(kind, name)) {
    picks.value = picks.value.filter((pick) => pick.kind !== kind || pick.name !== name)
  } else {
    picks.value = [...picks.value, { kind, name, source: kind, characterClass }]
  }
}

async function fetchEntries(kind: EndpointHallOfFameKind, rank: number, name: string) {
  const request = pendingRequest.then(() => props.controller.hallOfFame(kind, rank, name, PAGE_SIZE, PAGE_SIZE))

  pendingRequest = request.catch(() => undefined)

  loadingCount.value += 1

  try {
    return await request
  } finally {
    loadingCount.value -= 1
  }
}

async function showStart(kind: EndpointHallOfFameKind) {
  const name = getOwnName(kind)

  await show(kind, name ? 0 : 1, name)
}

async function show(kind: EndpointHallOfFameKind, rank: number, name: string) {
  const list = lists[kind]

  try {
    list.entries = await fetchEntries(kind, rank, name)
  } catch {
    useToast({ title: localize('not_found.title'), message: localize('not_found.message'), type: 'warning' })

    return
  }

  list.isLoaded = true
  list.isAtStart = false
  list.isAtEnd = false
  list.target = name ? name.toLowerCase() : rank

  await nextTick()

  const found = list.entries.find((entry) => entry.rank === list.target || entry.name.toLowerCase() === list.target)

  if (found && tab.value === kind) {
    listElement.value?.querySelector(`[data-rank="${found.rank}"]`)?.scrollIntoView({ block: 'center' })
  }
}

function scheduleSearch(kind: EndpointHallOfFameKind, value: string) {
  clearTimeout(searchTimeout)

  searchTimeout = setTimeout(() => void runSearch(kind, value.trim()), SEARCH_DELAY)
}

async function runSearch(kind: EndpointHallOfFameKind, query: string) {
  if (!query) return

  if (/^\d+$/.test(query)) {
    await show(kind, Number(query), '')
  } else {
    await show(kind, 0, query)
  }
}

function loadOnScroll() {
  const element = listElement.value
  if (!element || tab.value === 'selected' || isLoadingMore) return

  const kind = tab.value
  const list = lists[kind]

  if (!list.isAtEnd && element.scrollTop + element.clientHeight > element.scrollHeight - LOAD_DISTANCE) {
    void loadMore(kind, false, element)
  } else if (!list.isAtStart && element.scrollTop < LOAD_DISTANCE) {
    void loadMore(kind, true, element)
  }
}

async function loadMore(kind: EndpointHallOfFameKind, before: boolean, element: HTMLElement) {
  const list = lists[kind]

  const first = list.entries.at(0)
  const last = list.entries.at(-1)
  if (!first || !last) return

  if (before && first.rank <= 1) {
    list.isAtStart = true

    return
  }

  isLoadingMore = true

  const previousHeight = element.scrollHeight

  let added: EndpointHallOfFameEntry[] = []

  try {
    const entries = await fetchEntries(kind, before ? Math.max(1, first.rank - PAGE_SIZE - 1) : last.rank + PAGE_SIZE + 1, '')

    added = entries.filter((entry) => !list.entries.some((existing) => existing.rank === entry.rank))
  } catch {
    // The end of the Hall of Fame answers with an error
  }

  if (added.length === 0) {
    if (before) {
      list.isAtStart = true
    } else {
      list.isAtEnd = true
    }
  } else {
    list.entries = [...list.entries, ...added].sort((a, b) => a.rank - b.rank)

    await nextTick()

    if (before) {
      element.scrollTop += element.scrollHeight - previousHeight
    }
  }

  isLoadingMore = false
}

function confirm() {
  const players = picks.value.filter((pick) => pick.kind === 'players').map((pick) => pick.name)
  const guilds = picks.value.filter((pick) => pick.kind === 'guilds').map((pick) => pick.name)

  emit('confirm', players, guilds)
}
</script>
