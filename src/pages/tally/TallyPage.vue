<template>
  <Page width="1280px" @leave="confirmLeave">
    <div class="flex flex-col gap-3.5">
      <div class="grid min-h-20 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded bg-surface py-3 pr-4 pl-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <template v-if="shownPlayer || synchronization.isActive">
          <div class="flex items-center gap-3.5 max-md:pl-1">
            <template v-if="shownPlayer">
              <span class="size-14 shrink-0 overflow-hidden rounded bg-[#0c1a20] bg-[radial-gradient(closest-side,rgb(5_121_160/0.9),rgb(5_121_160/0))] max-md:hidden">
                <CharacterRenderer :data="shownPlayer" />
              </span>
              <div class="min-w-0">
                <div class="truncate text-lg leading-6 font-bold text-white">{{ shownPlayer.Name }}</div>
                <div class="text-xs leading-5 font-bold text-[#7fc8e0] uppercase">{{ formatWorldName(shownPlayer.Data.prefix) }}</div>
              </div>
            </template>
            <template v-else>
              <span class="flex size-14 shrink-0 items-center justify-center max-md:size-10">
                <SFIcon name="spinner" class="animate-spin text-2xl" />
              </span>
              <span class="text-muted max-md:sr-only">{{ localize.global('dungeons.sync_waiting') }}</span>
            </template>
          </div>
          <div class="min-w-25 text-center">
            <div role="timer" class="text-lg leading-6 font-bold tabular-nums" :class="startedAt ? 'text-white' : 'text-muted'">{{ formatClock(elapsed) }}</div>
            <div class="text-xs leading-5 text-muted">{{ period }}</div>
          </div>
        </template>
        <span v-else class="col-span-2 pl-1 text-muted">{{ localize('extension_required') }}</span>

        <div class="flex items-center justify-end gap-2">
          <SFTooltip :content="localize.global('stats.copy.csv')">
            <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('stats.copy.csv')" :disabled="!startedAt" @click="saveCSV">
              <SFIcon name="file-excel" />
            </SFButton>
          </SFTooltip>
          <SFButton v-if="isRunning" variant="primary" class="min-w-22" @click="end">{{ localize('end') }}</SFButton>
          <SFButton v-else variant="primary" class="min-w-22" :disabled="!synchronization.player" @click="begin">{{ localize('start') }}</SFButton>
        </div>
      </div>

      <div class="grid gap-3.5 xl:grid-cols-2">
        <ResourceTable v-model:filter="filter" :categories="leftCategories" />
        <ResourceTable v-model:filter="filter" :categories="rightCategories" />
      </div>

      <ChangesTable v-model:filter="filter" :changes="changes" />
    </div>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { useSimpleDialog } from '@utils/dialogs'
import { formatDate, formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { useInterval } from '@utils/utils'
import CharacterRenderer from '~/components/CharacterRenderer.vue'
import { Exporter } from '~/core/exporter'
import { type PlayerModel } from '~/core/models/player'
import Page from '~/pages/Page.vue'
import ChangesTable from './ChangesTable.vue'
import ResourceTable from './ResourceTable.vue'
import { createFoundItemsCategory, createResourceCategory, createSoldItemsCategory, createTallyChange, createTallyCSV, getStateSnapshot, hideUnchanged, readTallyState, type TallyChange, type TallyFilter, type TallyState } from './tally'

defineOptions({
  name: 'TallyPage'
})

const localize = useLocalize('tally')

const trackedPlayer = shallowRef<PlayerModel | null>(null)
const startState = shallowRef<TallyState | null>(null)
const currentState = shallowRef<TallyState | null>(null)
const changes = shallowRef<TallyChange[]>([])
const filter = ref<TallyFilter>('all')

const startedAt = ref<number | null>(null)
const endedAt = ref<number | null>(null)
const now = ref(Date.now())

useInterval(() => {
  now.value = Date.now()
}, 1000)

const synchronization = useGameSynchronization({
  snapshot: getStateSnapshot,
  onChange: updateState
})

const leftCategories = computed(() => hideUnchanged([createResourceCategory('character', startState.value, currentState.value, changes.value), createResourceCategory('blacksmith', startState.value, currentState.value, changes.value), createResourceCategory('pets', startState.value, currentState.value, changes.value)]))

const rightCategories = computed(() => hideUnchanged([createResourceCategory('fortress', startState.value, currentState.value, changes.value), createFoundItemsCategory(startState.value, currentState.value), createSoldItemsCategory(startState.value, changes.value)]))

const shownPlayer = computed(() => trackedPlayer.value ?? synchronization.player)

const isRunning = computed(() => startedAt.value !== null && endedAt.value === null)

const elapsed = computed(() => (startedAt.value === null ? 0 : Math.max(0, (endedAt.value ?? now.value) - startedAt.value)))

const period = computed(() => {
  if (startedAt.value === null) return localize('not_started')

  const start = formatDate(startedAt.value, false)

  return endedAt.value === null ? localize('started', { time: start }) : localize('period', { start, end: formatDate(endedAt.value, false) })
})

window.addEventListener('beforeunload', function (event) {
  if (isRunning.value) {
    event.preventDefault()
  }
})

function updateState(player: PlayerModel) {
  if (endedAt.value !== null) return

  const state = readTallyState(player)

  if (!isRunning.value) {
    startState.value = state
    currentState.value = state

    return
  }

  const previous = currentState.value
  if (!startState.value || !previous || previous.identifier !== state.identifier) return

  const change = createTallyChange(startState.value, previous, state)

  currentState.value = state

  if (change) {
    changes.value = [change, ...changes.value]
  }
}

function begin() {
  if (!synchronization.player) return

  const state = readTallyState(synchronization.player)

  trackedPlayer.value = synchronization.player
  startState.value = state
  currentState.value = state
  changes.value = []
  filter.value = 'all'

  now.value = Date.now()
  startedAt.value = now.value
  endedAt.value = null
}

function end() {
  endedAt.value = Date.now()
}

function saveCSV() {
  if (!startState.value || !currentState.value) return

  Exporter.csv(createTallyCSV(startState.value, currentState.value, changes.value, localize), `tally_${Date.now()}`)
}

function confirmLeave(event: MouseEvent) {
  if (!isRunning.value || event.ctrlKey || event.metaKey || event.shiftKey) return

  event.preventDefault()

  const address = (event.currentTarget as HTMLAnchorElement).href

  useSimpleDialog(
    {
      title: localize('leave.title'),
      message: localize('leave.message')
    },
    {
      onAccept: () => {
        end()

        window.location.href = address
      }
    }
  )
}

function formatClock(milliseconds: number) {
  const seconds = Math.trunc(milliseconds / 1000)
  const minutes = Math.trunc(seconds / 60)

  return [Math.trunc(minutes / 60), String(minutes % 60).padStart(2, '0'), String(seconds % 60).padStart(2, '0')].join(':')
}
</script>
