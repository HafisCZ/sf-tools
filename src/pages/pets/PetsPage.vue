<template>
  <Page width="1280px">
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <template v-if="!synchronization.isActive">
        <StatisticsIntegration type="players" :profile="SELF_PROFILE" :scope="listPlayers" @select="fillFromPlayer" />
        <span class="mx-1.5 h-5 w-px bg-tint-strong" />
        <SFButton variant="ghost" :disabled="isLogging" @click="clear">
          <SFIcon name="recycle" />
          {{ localize.global('analyzer.topbar.clear') }}
        </SFButton>
      </template>
      <span v-if="isSimulatorDebug" class="mx-1.5 h-5 w-px bg-tint-strong" />
      <SimulatorDebug logs @log="runLogged" />
    </template>

    <SFHeading level="1" class="sr-only">Pet Simulator</SFHeading>

    <div class="fixed inset-0 -z-10 bg-[url(/res/backgrounds/pets.webp)] bg-cover bg-center" />

    <div class="-mt-1.5 mb-5 flex min-h-12.5 items-stretch gap-6 border-b border-white/12 max-[820px]:flex-wrap max-[820px]:gap-y-0">
      <SFTabs v-model="tab" :options="tabOptions" class="min-h-12.5 text-base" />
      <SimulatorSettings ref="settings-ref" storage-key="pet_sim" :default-threads="4" :default-iterations="2500000" class="ml-auto w-52 max-[820px]:my-3 max-[820px]:w-full" />
    </div>

    <HabitatsView v-show="tab === 'habitats'" ref="habitats-ref" :player="player" :run="tab === 'habitats' ? run : null" />
    <PetsView v-show="tab === 'pets'" ref="pets-ref" :player="player" :run="tab === 'pets' ? run : null" @change="synchronization.pause" />

    <template #footer-left>
      <SimulatorDebugLink />
    </template>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTabs from '@library/SFTabs.vue'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { useSubmit } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import { type PlayerModel } from '~/core/models/player'
import { SELF_PROFILE } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import SimulatorDebug from '~/sim/components/SimulatorDebug.vue'
import SimulatorDebugLink from '~/sim/components/SimulatorDebugLink.vue'
import SimulatorSettings from '~/sim/components/SimulatorSettings.vue'
import { isSimulatorDebug, type SimulatorLogTarget } from '~/sim/debug'
import { type SimulatorRun } from '~/sim/types'
import HabitatsView from './components/HabitatsView.vue'
import PetsView from './components/PetsView.vue'

defineOptions({
  name: 'PetsPage'
})

const localize = useLocalize('pets')

const tab = ref<'habitats' | 'pets'>('habitats')

const player = shallowRef<PlayerModel | null>(null)

const settings = useTemplateRef('settings-ref')
const habitatsView = useTemplateRef('habitats-ref')
const petsView = useTemplateRef('pets-ref')

const isSettingsValid = useComponentValidation(settings)

const run = computed((): SimulatorRun | null => {
  if (!settings.value || !isSettingsValid.value) return null

  return {
    instances: settings.value.threads,
    iterations: settings.value.iterations
  }
})

const tabOptions = computed(() => [
  { value: 'habitats' as const, label: localize('tabs.habitats') },
  { value: 'pets' as const, label: localize('tabs.pets') }
])

const { submit: runLogged, isSubmitting: isLogging } = useSubmit(async (target: SimulatorLogTarget) => {
  const view = tab.value === 'habitats' ? habitatsView.value : petsView.value

  await view?.simulateLogged(50, target)
})

const synchronization = useGameSynchronization({
  snapshot: (entry) => [entry.Identifier, entry.Pets?.Levels, entry.Pets?.Dungeons, entry.Fortress?.Gladiator],
  onChange: synchronizePlayer
})

function listPlayers() {
  return DatabaseManager.getLatestPlayers(true).filter((entry) => (entry.Pets?.TotalLevel ?? 0) > 0)
}

function fillFromPlayer(entry: PlayerModel) {
  player.value = entry

  habitatsView.value?.fill(entry)
  petsView.value?.fill(entry)
}

function synchronizePlayer(entry: PlayerModel, previous: PlayerModel | null) {
  if (entry.Identifier !== previous?.Identifier) {
    fillFromPlayer(entry)

    return
  }

  player.value = entry

  habitatsView.value?.synchronize(entry)
  petsView.value?.synchronize(entry)
}

function clear() {
  player.value = null

  habitatsView.value?.clear()
  petsView.value?.clear()
}
</script>
