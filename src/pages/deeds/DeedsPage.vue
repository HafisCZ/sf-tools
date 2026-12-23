<template>
  <Page width="1280px">
    <template v-if="player" #nav-left>
      <CharacterSwitcher :player="player" @select="selectPlayer" />
    </template>

    <CharacterSelector v-if="!player" @select="selectPlayer" />
    <template v-else>
      <div class="mb-3.5 flex flex-wrap items-center gap-3.5">
        <SFSelect v-model="sort" :options="sortOptions" class="w-62.5 max-md:w-full" />
        <ul class="ml-auto flex gap-7 text-lg leading-none whitespace-nowrap max-md:w-full max-md:justify-between max-md:gap-2">
          <li v-for="count in counts" :key="count.label" :aria-label="`${count.label} ${count.value} / ${DEED_COUNT}`">
            <b :class="count.color">{{ count.value }}</b>
            <span class="text-muted"> / {{ DEED_COUNT }}</span>
          </li>
        </ul>
      </div>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-3.5">
        <DeedCard v-for="entry in entries" :key="entry.deed.Id" :deed="entry.deed" :total="entry.total" :percent="entry.percent" />
      </ul>
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type PlayerDeed, type PlayerModel } from '~/core/models/player'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSelector from '~/integration/CharacterSelector.vue'
import CharacterSwitcher from '~/integration/CharacterSwitcher.vue'
import { characterSelector } from '~/integration/selector'
import DeedCard from '~/pages/deeds/components/DeedCard.vue'
import Page from '~/pages/Page.vue'
import { DEED_KEYS, DEED_REQUIREMENTS } from '~/playa/deeds'

defineOptions({
  name: 'DeedsPage'
})

type DeedSort = 'progress' | 'name'

type DeedEntry = {
  deed: PlayerDeed
  name: string
  total: number
  percent: number
}

const DEED_COUNT = Object.keys(DEED_KEYS).length

const localize = useLocalize('deeds')

const player = shallowRef<PlayerModel | null>(null)

const sort = ref<DeedSort>('progress')

const sortOptions = computed<SelectOption<DeedSort>[]>(() => [
  {
    value: 'progress',
    label: localize('sort.progress')
  },
  {
    value: 'name',
    label: localize('sort.name')
  }
])

const counts = computed(() => [
  {
    label: localize.global('general.trophy_bronze'),
    value: player.value?.Deeds?.TrophiesBronze ?? 0,
    color: 'text-[#c98a58]'
  },
  {
    label: localize.global('general.trophy_silver'),
    value: player.value?.Deeds?.TrophiesSilver ?? 0,
    color: 'text-[#b8c4cc]'
  },
  {
    label: localize.global('general.trophy_gold'),
    value: player.value?.Deeds?.TrophiesGold ?? 0,
    color: 'text-[#e8b931]'
  }
])

const entries = computed(() => {
  const deeds = player.value?.Deeds

  return Object.keys(DEED_KEYS)
    .map((key): DeedEntry => {
      const id = Number(key)
      const deed = deeds?.List?.find((item) => item.Id === id) ?? {
        Id: id,
        Unlocked: 0,
        Count: 0
      }

      return {
        deed,
        name: localize.global(`general.deed_${id}`),
        total: deeds?.Progress?.[DEED_KEYS[id]] ?? 0,
        percent: deed.Unlocked === 3 ? 100 : Math.min(100, (100 * deed.Count) / DEED_REQUIREMENTS[id][deed.Unlocked])
      }
    })
    .sort(compareEntries)
})

watch(characterSelector.entries, (characters) => {
  const character = characters.find((entry) => entry.LinkId === player.value?.LinkId)
  if (character) {
    selectPlayer(character)
  }
})

onMounted(() => {
  void initialize()
})

async function initialize() {
  await characterSelector.load()

  const linkId = DatabaseManager.getLink(new URLSearchParams(window.location.search).get('id'))

  if (linkId && DatabaseManager.Players[linkId]) {
    selectPlayer(DatabaseManager.Players[linkId].Latest)
  }
}

function selectPlayer(entry: PlayerModel) {
  player.value = DatabaseManager.Players[entry.LinkId].Latest
}

function compareEntries(a: DeedEntry, b: DeedEntry) {
  if (sort.value === 'name') return a.name.localeCompare(b.name)

  return Number(a.deed.Unlocked === 3) - Number(b.deed.Unlocked === 3) || b.percent - a.percent || a.deed.Id - b.deed.Id
}
</script>
