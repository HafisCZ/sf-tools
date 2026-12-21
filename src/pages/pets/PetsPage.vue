<template>
  <Page>
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <StatisticsIntegration v-if="!synchronization.isActive" type="players" :profile="SELF_PROFILE" :scope="listPlayers" @select="fillFromPlayer" />
      <span v-if="isSimulatorDebug" class="mx-1.5 h-5 w-px bg-tint-strong" />
      <SimulatorDebug logs @log="runLogged" />
    </template>

    <div class="grid grid-cols-16 items-center gap-3.5">
      <div class="col-span-4 flex items-center gap-1.5">
        <SimulatorSettings ref="settings-ref" storage-key="pet_sim" :default-threads="4" :default-iterations="2500000" class="flex-[2]" />
        <span>/</span>
        <div class="min-w-0 flex-1">
          <SFTooltip :content="localize('generate.iterations')">
            <SFNumber ref="map-iterations-ref" v-model="mapIterations" :aria-label="localize('generate.iterations')" :min="1" :step="1" centered />
          </SFTooltip>
        </div>
      </div>
      <SFHeading level="1" class="col-span-4 col-start-7 text-center">Pet Simulator</SFHeading>
      <div class="col-span-3 col-start-14 flex justify-end gap-2">
        <SFButton variant="outline" :disabled="isSimulating ? 'loading' : isRunning || !canSimulate" @click="simulate">
          {{ localize.global('general.simulate') }}
        </SFButton>
        <SFDropdown :items="generateItems" :label="localize('generate.one')" variant="outline" float="left" :disabled="isGenerating ? 'loading' : isRunning || !canGenerate">
          <SFIcon name="table-cells" />
        </SFDropdown>
        <SFTooltip :content="localize('simulate_dungeons')">
          <SFButton variant="outline" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('simulate_dungeons')" :disabled="isSimulatingDungeons ? 'loading' : isRunning || !canSimulateDungeons" @click="simulateDungeons">
            <SFIcon name="dungeon" />
          </SFButton>
        </SFTooltip>
      </div>
    </div>

    <div class="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-7">
      <PetPicker v-model="picks[0]" @update:model-value="synchronizePick" />
      <div class="flex min-w-[120px] flex-col items-center transition-opacity" :class="{ 'opacity-50': result !== null && isResultOutdated }">
        <span class="text-2xl leading-8 font-bold" :class="result === null ? 'text-faint' : 'text-white'">{{ result === null ? '-' : formatPetChance(result) }}</span>
        <span class="text-xs font-bold text-muted">{{ localize.global('general.win_chance') }}</span>
      </div>
      <PetPicker v-model="picks[1]" />
    </div>

    <div class="mt-3.5 grid gap-7 md:grid-cols-2">
      <PetEditor ref="editor-a-ref" :pet="picks[0]" :model="models[0]" :fight-stats="models[1] !== null" @change="synchronization.pause" />
      <PetEditor ref="editor-b-ref" :pet="picks[1]" :model="models[1]" :fight-stats="models[0] !== null" @change="synchronization.pause" />
    </div>

    <template #footer-left>
      <SimulatorDebugLink />
    </template>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdown from '@library/SFDropdown.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFNumber from '@library/SFNumber.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { type DropdownItem } from '@utils/components'
import { useDialog } from '@utils/dialogs'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { useToast } from '@utils/toasts'
import { sequence, sortDescending, useSubmit } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import { type PetHabitat, type PlayerModel } from '~/core/models/player'
import { ModelUtils } from '~/core/models/utils'
import { SELF_PROFILE } from '~/core/profiles'
import { Store } from '~/core/store'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import SimulatorDebug from '~/sim/components/SimulatorDebug.vue'
import SimulatorDebugLink from '~/sim/components/SimulatorDebugLink.vue'
import SimulatorSettings from '~/sim/components/SimulatorSettings.vue'
import { isSimulatorDebug, simulatorConfig, type SimulatorLogTarget } from '~/sim/debug'
import { usePetSimulator, type PetResult } from '~/sim/pets'
import { CONFIG, type SimulatorModel } from '~/sim/workers/base'
import { PetModel, type SimulatorPet } from '~/sim/workers/pets'
import PetEditor from './components/PetEditor.vue'
import PetPicker from './components/PetPicker.vue'
import PetMapDialog from './dialogs/PetMapDialog.vue'
import PetResultsDialog from './dialogs/PetResultsDialog.vue'
import { formatPetChance } from './pets'

defineOptions({
  name: 'PetsPage'
})

type ResultsDialog = {
  update: (values: { results: PetResult[] }) => void
}

const MAP_ITERATIONS_KEY = 'pet_sim/map_iterations'

// Index is the pet type
const HABITATS: PetHabitat[] = ['Shadow', 'Light', 'Earth', 'Fire', 'Water']

const localize = useLocalize('pets')

const petSimulator = usePetSimulator()

const mapIterations = ref(readMapIterations())

const picks = ref<[Pick<SimulatorPet, 'Type' | 'Pet'>, Pick<SimulatorPet, 'Type' | 'Pet'>]>([
  { Type: 0, Pet: 0 },
  { Type: 0, Pet: 0 }
])

const result = ref<number | null>(null)
const isResultOutdated = ref(false)

const player = shallowRef<PlayerModel | null>(null)

const models = shallowRef<[SimulatorModel | null, SimulatorModel | null]>([null, null])

let resultsDialog: ResultsDialog | null = null

let filledBoss: SimulatorPet | null = null

const editorA = useTemplateRef('editor-a-ref')
const editorB = useTemplateRef('editor-b-ref')
const settings = useTemplateRef('settings-ref')

const isSettingsValid = useComponentValidation(settings)

const isMapSettingsValid = useComponentValidation(settings, useTemplateRef('map-iterations-ref'))

const petA = computed((): SimulatorPet | null => (editorA.value?.isValid ? editorA.value.read() : null))
const petB = computed((): SimulatorPet | null => (editorB.value?.isValid ? editorB.value.read() : null))

const canSimulate = computed(() => isSettingsValid.value && petA.value !== null && petB.value !== null)

const canGenerate = computed(() => isMapSettingsValid.value && petA.value?.Boss === 0 && petB.value?.Boss === 1)

const canSimulateDungeons = computed(() => isSettingsValid.value && hasDungeonsLeft(player.value))

const { submit: simulate, isSubmitting: isSimulating } = useSubmit(async () => {
  if (!settings.value) return

  const instances = Math.max(1, settings.value.threads)
  const iterations = Math.max(1, settings.value.iterations)

  await runSimulation(instances, iterations)
})

const { submit: runLogged, isSubmitting: isLogging } = useSubmit(async (target: SimulatorLogTarget) => {
  await runSimulation(1, 50, target)
})

const { submit: generate, isSubmitting: isGenerating } = useSubmit(generateMaps)

const { submit: simulateDungeons, isSubmitting: isSimulatingDungeons } = useSubmit(runDungeonSimulation)

const { submit: rerun, isSubmitting: isRerunning } = useSubmit(updateResults)

const isRunning = computed(() => isSimulating.value || isLogging.value || isGenerating.value || isSimulatingDungeons.value || isRerunning.value)

const synchronization = useGameSynchronization({
  snapshot: (entry) => [entry.Identifier, entry.Pets?.Levels, entry.Pets?.Dungeons, entry.Fortress?.Gladiator],
  onChange: synchronizePlayer,
  afterChange: rerun,
  afterChangeDebounce: 1000,
  isBusy: () => isRunning.value
})

const generateItems = computed<DropdownItem[]>(() => [
  { label: localize('generate.one'), action: () => void generate(1) },
  { label: localize('generate.five'), action: () => void generate(5) },
  { label: localize('generate.ten'), action: () => void generate(10) }
])

watch(mapIterations, (value) => {
  if (value !== null && value >= 1) {
    Store.shared.set(MAP_ITERATIONS_KEY, String(value), true)
  }
})

// The stats are calculated with the global CONFIG, so the debug config is applied to it
watch([petA, petB, simulatorConfig], ([a, b, config]) => {
  CONFIG.set(config)

  const modelA = a && PetModel.getModel(a)
  const modelB = b && PetModel.getModel(b)

  if (modelA && modelB) {
    modelA.initialize(modelB)
    modelB.initialize(modelA)
  } else {
    modelA?.initialize(modelA)
    modelB?.initialize(modelB)
  }

  models.value = [modelA, modelB]

  isResultOutdated.value = true
})

function readMapIterations() {
  const value = Number(Store.shared.get(MAP_ITERATIONS_KEY, 1e5, true))

  return Number.isFinite(value) ? value : null
}

function hasDungeonsLeft(entry: PlayerModel | null) {
  return entry?.Pets?.Dungeons?.some((pet) => pet < 20) ?? false
}

function listPlayers() {
  return DatabaseManager.getLatestPlayers(true).filter((entry) => (entry.Pets?.TotalLevel ?? 0) > 0)
}

function getHabitatPets(entry: PlayerModel, type: number): SimulatorPet[] {
  if (!entry.Pets) return []

  const habitat = HABITATS[type]
  const levels = entry.Pets[`${habitat}Levels`] as number[]

  const values = {
    Type: type,
    Boss: 0,
    Pack: entry.Pets[`${habitat}Count`] as number,
    At100: levels.filter((level) => level >= 100 && level < 150).length,
    At150: levels.filter((level) => level >= 150 && level < 200).length,
    At200: levels.filter((level) => level === 200).length,
    Gladiator: entry.Fortress?.Gladiator ?? 0
  }

  return levels.map((level, index) => ({ ...values, Pet: index, Level: level }))
}

function getPetsFor(entry: PlayerModel, type: number): [pet: SimulatorPet | null, boss: SimulatorPet | null] {
  if (!entry.Pets) return [null, null]

  const pets = getHabitatPets(entry, type).filter((pet) => pet.Level > 0)

  const strongest = sortDescending(
    pets.map((pet) => ({ pet, power: ModelUtils.estimatePower(PetModel.getModel(pet).Player) })),
    (item) => item.power
  ).at(0)

  const dungeonPet = (entry.Pets.Dungeons as number[])[type]
  const boss = dungeonPet < 20 ? { Type: type, Pet: dungeonPet, Boss: 1, Level: 0, Pack: 0, At100: 0, At150: 0, At200: 0, Gladiator: 0 } : null

  return [strongest?.pet ?? null, boss]
}

function fillFromPlayer(entry: PlayerModel) {
  player.value = entry

  if (!editorA.value || !editorB.value) return

  const [pet, boss] = getPetsFor(entry, picks.value[0].Type)

  picks.value = [
    { Type: pet?.Type ?? 0, Pet: pet?.Pet ?? 0 },
    { Type: boss?.Type ?? 0, Pet: boss?.Pet ?? 0 }
  ]

  editorA.value.fill(pet)
  editorB.value.fill(boss)

  filledBoss = boss
}

function fillPickedPet(entry: PlayerModel) {
  const pick = picks.value[0]

  editorA.value?.fill(getHabitatPets(entry, pick.Type).at(pick.Pet) ?? null)
}

function synchronizePick() {
  if (synchronization.player && !synchronization.isPaused) {
    fillPickedPet(synchronization.player)
  }
}

function synchronizePlayer(entry: PlayerModel, previous: PlayerModel | null) {
  if (entry.Identifier !== previous?.Identifier) {
    fillFromPlayer(entry)

    return
  }

  player.value = entry

  fillPickedPet(entry)

  const type = picks.value[1].Type

  if (entry.Pets?.Dungeons?.[type] !== previous.Pets?.Dungeons?.[type]) {
    filledBoss = getPetsFor(entry, type)[1]

    if (filledBoss) {
      picks.value[1] = { Type: filledBoss.Type, Pet: filledBoss.Pet }
    }
  }

  editorB.value?.fill(filledBoss)
}

async function runSimulation(instances: number, iterations: number, log?: SimulatorLogTarget) {
  const a = petA.value
  const b = petB.value

  if (!a || !b) return

  const fight = await petSimulator.simulateFight(a, b, { instances, iterations }, log)

  if (!fight) return

  result.value = fight.chance
  isResultOutdated.value = false
}

async function generateMaps(count: number) {
  const a = petA.value
  const b = petB.value

  if (!settings.value || !canGenerate.value || !a || !b) return

  const instances = Math.max(1, settings.value.threads)
  const iterations = Math.max(1, mapIterations.value || 1e5)

  const generated = await petSimulator.generateMaps(a, b, count, { instances, iterations })

  if (!generated) return

  useDialog(PetMapDialog, { pet: a, maps: generated.maps })
}

function getDungeonMatches(entry: PlayerModel) {
  return sequence(5).flatMap((type) => {
    const [pet, boss] = getPetsFor(entry, type)

    return pet && boss ? [{ pet, boss }] : []
  })
}

async function findDungeonResults(matches: ReturnType<typeof getDungeonMatches>) {
  if (!settings.value) return null
  if (matches.length === 0) return []

  const instances = Math.max(1, settings.value.threads)
  const iterations = Math.max(1, settings.value.iterations)

  const dungeons = await petSimulator.simulateDungeons(matches, { instances, iterations })

  return dungeons && sortDescending(dungeons.results, (item) => item.chance)
}

async function runDungeonSimulation() {
  const entry = player.value

  if (!entry || !hasDungeonsLeft(entry)) return

  const matches = getDungeonMatches(entry)

  useToast({ title: localize('bulk.toast.title'), message: `${localize('bulk.toast.matches')} ${matches.length}` })

  const results = await findDungeonResults(matches)

  if (!results) return

  resultsDialog = useDialog(
    PetResultsDialog,
    { results },
    {
      callback: () => {
        resultsDialog = null
      }
    }
  )
}

async function updateResults() {
  const dialog = resultsDialog
  const entry = player.value

  if (!dialog || !entry) return

  const results = await findDungeonResults(getDungeonMatches(entry))

  if (results && resultsDialog === dialog) {
    dialog.update({ results })
  }
}
</script>
