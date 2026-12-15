<template>
  <Page>
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <template v-if="!synchronization.isActive">
        <StatisticsIntegration type="players" :profile="SELF_PROFILE_WITH_GROUP" :scope="listPlayersWithPets" @select="selectPlayer" />
        <span class="mx-1.5 h-5 w-px bg-tint-strong" />
        <SFButton variant="ghost" @click="clear">
          <SFIcon name="recycle" />
          {{ localize.global('analyzer.topbar.clear') }}
        </SFButton>
      </template>
    </template>

    <div class="grid grid-cols-2 gap-7 md:grid-cols-3 min-[62rem]:grid-cols-5">
      <PetCard v-for="entry in pets" :key="entry.index" :index="entry.index" :owned="entry.owned" :locked="entry.locked" :available="entry.available" :wait-time="entry.waitTime" @click="togglePet(entry.index)" />
    </div>

    <template #footer-left>
      <SFParagraph>
        <span v-html="localize('footer#')" />
      </SFParagraph>
    </template>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFParagraph from '@library/SFParagraph.vue'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { useInterval } from '@utils/utils'
import PetCard from './components/PetCard.vue'
import { type PlayerModel } from '~/core/models/player'
import { SELF_PROFILE_WITH_GROUP } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import { PetData, type Pet } from '~/playa/pets'

defineOptions({
  name: 'CalendarPage'
})

const localize = useLocalize('pets.calendar')

const player = shallowRef<PlayerModel | null>(null)
const ownedPets = ref(PetData.map(() => false))

// Sort offsets that put collected pets last, then locked ones
const COLLECTED_ORDER = 3156000000000
const LOCKED_ORDER = 315600000000

const now = ref(Date.now())

useInterval(() => {
  now.value = Date.now()
}, 60000)

const synchronization = useGameSynchronization({
  snapshot: (entry) => [entry.Identifier, PetData.map((pet, index) => [isOwned(entry, index), isLocked(entry, pet, index)])],
  onChange: selectPlayer,
  fields: () => ownedPets.value
})

const pets = computed(() => {
  const entries = PetData.map((pet, index) => {
    const [start, end] = pet.next() as [Date, Date]

    const owned = ownedPets.value[index]
    const locked = player.value !== null && isLocked(player.value, pet, index)
    const waitTime = Math.ceil(Math.max(0, start.getTime() - now.value) / 60000) * 60000

    return {
      index,
      owned,
      locked,
      available: start.getTime() <= now.value && now.value <= end.getTime(),
      waitTime,
      order: owned ? COLLECTED_ORDER + index : locked ? LOCKED_ORDER + index : waitTime
    }
  })

  return entries.sort((a, b) => a.order - b.order)
})

function isOwned(entry: PlayerModel, index: number) {
  return (entry.Pets?.Levels?.[index] ?? 0) > 0
}

// The first 3 pets of an element are always open
function isLocked(entry: PlayerModel, pet: Pet, index: number) {
  const element = Math.trunc(index / 20)
  const unlocked = Math.max(entry.Pets?.Dungeons?.[element] || 0, 3)

  return unlocked <= index % 20 || (typeof pet.condition === 'function' && !pet.condition(entry))
}

function listPlayersWithPets() {
  return DatabaseManager.getLatestPlayers(true).filter((entry) => entry.Pets?.Levels)
}

function selectPlayer(entry: PlayerModel) {
  player.value = entry
  ownedPets.value = PetData.map((_, index) => isOwned(entry, index))
}

function togglePet(index: number) {
  ownedPets.value[index] = !ownedPets.value[index]
}

function clear() {
  player.value = null
  ownedPets.value = PetData.map(() => false)
}
</script>
