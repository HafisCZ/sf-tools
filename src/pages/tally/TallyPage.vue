<template>
  <Page width="1280px">
    <div v-if="isUnavailable" class="pointer-events-none fixed inset-0 flex items-center justify-center p-4">
      <div role="alert" class="pointer-events-auto flex max-w-[400px] flex-col items-center gap-6 text-center text-body">
        {{ localize(synchronization.isActive ? 'extension_unanswered' : 'extension_required') }}
        <div class="flex gap-4">
          <SFTooltip :content="localize.global('index.extension_chrome.title')">
            <a href="https://chromewebstore.google.com/detail/sftools/nfbjinbecipijbnflmalnmbdnfmomjfb" target="_blank" :aria-label="localize.global('index.extension_chrome.title')" class="transition hover:brightness-125">
              <img src="/res/tools/extension_chrome.webp" alt="" class="size-11" />
            </a>
          </SFTooltip>
          <SFTooltip :content="localize.global('index.extension_firefox.title')">
            <a href="https://addons.mozilla.org/en-US/firefox/addon/sftools/" target="_blank" :aria-label="localize.global('index.extension_firefox.title')" class="transition hover:brightness-125">
              <img src="/res/tools/extension_firefox.webp" alt="" class="size-11" />
            </a>
          </SFTooltip>
          <SFTooltip :content="localize.global('index.extension_steam.title')">
            <a href="https://apps.microsoft.com/detail/9pk8d7jhbjkv" target="_blank" :aria-label="localize.global('index.extension_steam.title')" class="transition hover:brightness-125">
              <img src="/res/tools/extension_steam.webp" alt="" class="size-11" />
            </a>
          </SFTooltip>
        </div>
      </div>
    </div>
    <div v-else class="flex flex-col gap-3.5">
      <div class="grid min-h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 rounded bg-surface py-3 pr-4 pl-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <span v-if="recording.isUnanswered" class="col-span-full pl-1 text-muted">{{ localize('extension_unanswered') }}</span>
        <template v-else>
          <div class="grid grid-cols-3 gap-2 max-md:col-span-full md:grid-cols-[repeat(auto-fill,144px)]">
            <CharacterTile
              v-for="tab in tabs"
              :key="tab.key"
              :name="tab.player.Name"
              :level="tab.player.Level"
              :character-class="tab.player.Class"
              :world="formatWorldName(tab.player.Data.prefix)"
              :portrait="tab.player"
              :selected="tab.key === selectedTab?.key"
              hoverable
              :aria-pressed="tab.key === selectedTab?.key"
              :class="{ 'opacity-60 transition-opacity hover:opacity-100': tab.key !== selectedTab?.key }"
              @click="selectedKey = tab.key"
            />
            <div v-if="tabs.length === 0" role="status" class="relative flex aspect-square items-center justify-center" :aria-label="localize.global('dungeons.sync_waiting')">
              <img src="/res/endpoint/tile.webp" alt="" class="absolute inset-0 size-full" />
              <span class="absolute inset-0 bg-[radial-gradient(closest-side,rgb(5_121_160/0.95),rgb(5_121_160/0))] opacity-75" />
              <span class="absolute inset-[3px] rounded border border-line shadow-[0_0_0_1px_rgb(0_0_0/0.35)]" />
              <SFIcon name="spinner" class="relative animate-spin text-3xl text-white" />
            </div>
          </div>
          <div class="min-w-25 md:text-center">
            <div role="timer" class="text-lg leading-6 font-bold tabular-nums" :class="recording.startedAt ? 'text-white' : 'text-muted'">{{ formatClock(elapsed) }}</div>
            <div class="text-xs leading-5 text-muted">{{ period }}</div>
          </div>
          <div class="flex items-center justify-end gap-2">
            <SFTooltip :content="localize.global('stats.copy.csv')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('stats.copy.csv')" :disabled="!selectedCharacter" @click="saveCSV">
                <SFIcon name="file-excel" />
              </SFButton>
            </SFTooltip>
            <SFButton v-if="recording.isRunning" variant="primary" class="min-w-22" @click="recording.end">{{ localize('end') }}</SFButton>
            <SFButton v-else variant="primary" class="min-w-22" @click="begin">{{ localize('start') }}</SFButton>
          </div>
        </template>
      </div>

      <div class="grid gap-3.5 xl:grid-cols-2">
        <ResourceTable v-model:filter="filter" :categories="leftCategories" />
        <ResourceTable v-model:filter="filter" :categories="rightCategories" />
      </div>

      <ChangesTable v-model:filter="filter" :changes="changes" />
    </div>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { formatDate, formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { useInterval } from '@utils/utils'
import CharacterTile from '~/components/CharacterTile.vue'
import { Exporter } from '~/core/exporter'
import { type PlayerModel } from '~/core/models/player'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import ChangesTable from './ChangesTable.vue'
import { useTallyRecording } from './recording'
import ResourceTable from './ResourceTable.vue'
import { createFoundItemsCategory, createResourceCategory, createSoldItemsCategory, createTallyCSV, getStateSnapshot, hideUnchanged, type TallyFilter } from './tally'

defineOptions({
  name: 'TallyPage'
})

type CharacterTab = {
  key: string
  player: PlayerModel
}

const localize = useLocalize('tally')

const recording = useTallyRecording()

const synchronization = useGameSynchronization({
  snapshot: getStateSnapshot
})

const filter = ref<TallyFilter>('all')
const selectedKey = ref<string | null>(null)
const now = ref(Date.now())

useInterval(() => {
  now.value = Date.now()
}, 1000)

const isUnavailable = computed(() => !synchronization.isActive || (recording.isUnanswered && recording.startedAt === null))

const tabs = computed((): CharacterTab[] => {
  if (recording.startedAt !== null) return recording.characters
  if (!synchronization.player) return []

  return [
    {
      key: synchronization.player.Identifier,
      player: synchronization.player
    }
  ]
})

const selectedTab = computed(() => tabs.value.find((tab) => tab.key === selectedKey.value) ?? tabs.value[0])

const selectedCharacter = computed(() => recording.characters.find((character) => character.key === selectedTab.value?.key))

const start = computed(() => selectedCharacter.value?.start ?? null)
const current = computed(() => selectedCharacter.value?.current ?? null)
const changes = computed(() => selectedCharacter.value?.changes ?? [])

const LEFT_CATEGORIES = ['character', 'attributes', 'blacksmith', 'pets'] as const

const leftCategories = computed(() => hideUnchanged(LEFT_CATEGORIES.map((key) => createResourceCategory(key, start.value, current.value, changes.value))))

const rightCategories = computed(() => hideUnchanged([createResourceCategory('fortress', start.value, current.value, changes.value), createFoundItemsCategory(start.value, current.value), createSoldItemsCategory(start.value, changes.value)]))

const elapsed = computed(() => (recording.startedAt === null ? 0 : Math.max(0, (recording.endedAt ?? now.value) - recording.startedAt)))

const period = computed(() => {
  if (recording.startedAt === null) return localize('not_started')

  const startTime = formatDate(recording.startedAt, false)

  return recording.endedAt === null ? localize('started', { time: startTime }) : localize('period', { start: startTime, end: formatDate(recording.endedAt, false) })
})

watch([() => recording.startedAt, () => synchronization.player !== null], () => {
  const identifier = synchronization.player?.Identifier

  selectedKey.value = recording.characters.find((character) => character.player.Identifier === identifier)?.key ?? null
})

function begin() {
  filter.value = 'all'

  recording.start()
}

function saveCSV() {
  if (!selectedCharacter.value) return

  Exporter.csv(createTallyCSV(selectedCharacter.value.start, selectedCharacter.value.current, selectedCharacter.value.changes, localize), `tally_${Date.now()}`)
}

function formatClock(milliseconds: number) {
  const seconds = Math.trunc(milliseconds / 1000)
  const minutes = Math.trunc(seconds / 60)

  return [Math.trunc(minutes / 60), String(minutes % 60).padStart(2, '0'), String(seconds % 60).padStart(2, '0')].join(':')
}
</script>
