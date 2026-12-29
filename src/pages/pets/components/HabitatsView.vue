<template>
  <div class="flex flex-col gap-5">
    <ElementStrip v-model="type" :elements="elements" />

    <div class="grid grid-cols-[372px_minmax(0,1fr)] items-start gap-5 max-[820px]:grid-cols-[minmax(0,1fr)]">
      <GlassPane :aria-label="localize('habitats.stats')">
        <div v-if="!props.player" class="border-b border-line p-4">
          <SFSelect ref="next-ref" :model-value="plan.next" :label="localize('habitats.next')" :options="nextOptions" @update:model-value="pickNextHabitat" />
        </div>
        <PetStats class="px-4 pt-3.5 pb-4" :pet-name="getPetName(activePet)" :habitat-name="getPetName(activeHabitat)" :pet="stats.pet" :habitat="stats.habitat" />
      </GlassPane>

      <div class="flex min-w-0 flex-col gap-1.5">
        <section v-if="defeated.length > 0" class="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-1.5" :aria-label="localize('habitats.defeated')">
          <HabitatTile v-for="entry in defeated" :key="`${type}-${entry.habitat}`" :type="type" :habitat="entry.habitat" :status="entry.status" />
        </section>

        <section v-if="rows.length > 0" class="flex flex-col gap-1.5" :aria-label="localize('habitats.list')">
          <HabitatCard
            v-for="row in rows"
            :key="`${type}-${row.habitat}`"
            :type="type"
            :habitat="row.habitat"
            :status="row.status"
            :chance="row.chance"
            :outdated="row.isOutdated"
            :active="row.habitat === activeHabitat.Pet"
            :removable="row.step > 0 && row.step === plan.changes.length - 1"
            @activate="hoveredHabitat = row.habitat"
            @remove="removeHabitat"
          >
            <HabitatChange ref="changeRows" v-model="plan.changes[row.step]" :type="type" :habitat="row.habitat" :levels="savedLevels" :values="getValues(type, row.step + 1)" />
          </HabitatCard>
          <GlassPane v-if="plan.next + plan.changes.length < 20">
            <button type="button" class="flex h-9.5 w-full cursor-pointer items-center justify-center gap-2 rounded-lg text-white/75 transition outline-none hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-accent" @click="addHabitat">
              {{ localize('habitats.show_next') }}
              <SFIcon name="chevron-down" />
            </button>
          </GlassPane>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFIcon from '@library/SFIcon.vue'
import SFSelect from '@library/SFSelect.vue'
import { useLocalize } from '@utils/localization'
import { clamp, sequence, useInterval } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import { type PlayerModel } from '~/core/models/player'
import GlassPane from '~/pages/components/GlassPane.vue'
import { getPetAvailability } from '~/playa/pets'
import { simulatorConfig, type SimulatorLogTarget } from '~/sim/debug'
import { type PetMatch, usePetSimulator } from '~/sim/pets'
import { type SimulatorRun } from '~/sim/types'
import { CONFIG } from '~/sim/workers/base'
import { PetModel, type SimulatorPet } from '~/sim/workers/pets'
import { applyPetChanges, createHabitat, dropReachedValues, formatPetStats, getHabitatPets, getPetName, getStrongestPet, getUnlockedPetCount, type HabitatStatus, type PetChange, type PetStatsText } from '../pets'
import ElementStrip from './ElementStrip.vue'
import HabitatCard from './HabitatCard.vue'
import HabitatChange from './HabitatChange.vue'
import HabitatTile from './HabitatTile.vue'
import PetStats from './PetStats.vue'

defineOptions({
  name: 'HabitatsView'
})

const props = defineProps<{
  /**
   * Character whose pets are shown, without one everything is typed by hand
   */
  player: PlayerModel | null
  /**
   * Threads and fights for every habitat, null pauses the simulation
   */
  run: SimulatorRun | null
}>()

defineExpose({
  fill,
  synchronize,
  clear,
  simulateLogged
})

type ElementPlan = {
  pet: number
  next: number
  changes: PetChange[]
}

const localize = useLocalize('pets')

const type = ref(0)
const plans = ref<ElementPlan[]>(sequence(5).map(createPlan))

const hoveredHabitat = ref<number | null>(null)

const now = ref(Date.now())

useInterval(() => {
  now.value = Date.now()
}, 60000)

// Not useTemplateRef, it does not notice rows added later
const changeRows = ref<{ isValid: boolean }[]>([])

const isValid = useComponentValidation(useTemplateRef('next-ref'), changeRows)

const plan = computed(() => plans.value[type.value])

const savedPets = computed(() => sequence(5).map((index) => (props.player ? getHabitatPets(props.player, index) : [])))

const savedLevels = computed(() => (props.player ? savedPets.value[type.value].map((pet) => pet.Level) : undefined))

const petSimulator = usePetSimulator({
  matches: listMatches,
  run: () => (isValid.value ? props.run : null)
})

const nextOptions = computed(() => sequence(20).map((index) => ({ value: index, label: `${index + 1}. ${getPetName({ Type: type.value, Pet: index })}` })))

const elements = computed(() =>
  plans.value.map((entry, index) => ({
    type: index,
    pet: getFighter(index, Math.min(entry.next, 19)).Pet,
    habitat: entry.next,
    ...petSimulator.getResult(`${index}-${entry.next}`)
  }))
)

const rows = computed(() => {
  const count = plan.value.next < 20 ? plan.value.changes.length : 0

  return sequence(count).map((step) => ({
    step,
    habitat: plan.value.next + step,
    status: getStatus(plan.value.next + step),
    ...petSimulator.getResult(`${type.value}-${plan.value.next + step}`)
  }))
})

const defeated = computed(() =>
  sequence(plan.value.next).map((habitat) => ({
    habitat,
    status: getStatus(habitat)
  }))
)

const activeHabitat = computed(() => {
  const hovered = rows.value.find((row) => row.habitat === hoveredHabitat.value)

  return createHabitat({ Type: type.value, Pet: hovered?.habitat ?? Math.min(plan.value.next, 19) })
})

const activePet = computed(() => getFighter(type.value, activeHabitat.value.Pet))

const stats = shallowRef<{ pet: PetStatsText; habitat: PetStatsText }>(getStats())

watch([activePet, activeHabitat, simulatorConfig, () => localize.global('general.none')], () => {
  stats.value = getStats()
})

watch(type, () => {
  hoveredHabitat.value = null
})

function createPlan(): ElementPlan {
  return {
    pet: 0,
    next: 0,
    changes: [createChange(0)]
  }
}

function createChange(pet: number): PetChange {
  return {
    pet,
    level: null,
    pack: null,
    at100: null,
    gladiator: null
  }
}

function getStatus(habitat: number): HabitatStatus {
  return {
    owned: Boolean(savedLevels.value?.[habitat]),
    ...getPetAvailability(20 * type.value + habitat, now.value)
  }
}

function getValues(index: number, count: number) {
  const entry = plans.value[index]
  const pets = savedPets.value[index]
  const saved = pets.at(entry.pet)

  const base = {
    pet: entry.pet,
    level: saved?.Level ?? 0,
    pack: saved?.Pack ?? 0,
    at100: saved?.At100 ?? 0,
    gladiator: saved?.Gladiator ?? 0
  }

  return applyPetChanges(
    base,
    entry.changes.slice(0, count),
    pets.map((pet) => pet.Level)
  )
}

function getFighter(index: number, habitat: number): SimulatorPet {
  const values = getValues(index, habitat - plans.value[index].next + 1)
  const saved = savedPets.value[index].at(0)

  return {
    Name: getPetName({ Type: index, Pet: values.pet }),
    Type: index,
    Pet: values.pet,
    Boss: 0,
    Level: values.level,
    Pack: values.pack,
    At100: values.at100,
    At150: saved?.At150 ?? 0,
    At200: saved?.At200 ?? 0,
    Gladiator: values.gladiator
  }
}

function isReady(fighter: SimulatorPet) {
  return fighter.Level >= 1
}

function listMatches() {
  return plans.value
    .flatMap((entry, index) => {
      const count = index === type.value ? entry.changes.length : 1

      return sequence(entry.next < 20 ? count : 0).map((step) => createMatch(index, entry.next + step))
    })
    .filter((match) => isReady(match.pet))
}

function createMatch(index: number, habitat: number): PetMatch {
  return {
    id: `${index}-${habitat}`,
    pet: getFighter(index, habitat),
    enemy: createHabitat({ Type: index, Pet: habitat })
  }
}

function getStats() {
  CONFIG.set(simulatorConfig.value)

  const isPetReady = isReady(activePet.value)

  const pet = PetModel.getModel(activePet.value)
  const habitat = PetModel.getModel(activeHabitat.value)

  pet.initialize(habitat)
  habitat.initialize(pet)

  return {
    pet: formatPetStats(pet, isPetReady ? 'all' : 'class'),
    habitat: formatPetStats(habitat, isPetReady ? 'all' : 'basic')
  }
}

function pickNextHabitat(habitat: number) {
  plan.value.next = habitat
  plan.value.changes = plan.value.changes.slice(0, 1)

  const change = plan.value.changes[0]

  if (change.pet >= getUnlockedPetCount(habitat)) {
    change.pet = 0
    change.level = null
  }
}

function addHabitat() {
  plan.value.changes.push(createChange(plan.value.changes.at(-1)?.pet ?? plan.value.pet))
}

function removeHabitat() {
  plan.value.changes.pop()
}

function getNextHabitat(player: PlayerModel, index: number) {
  return clamp((player.Pets?.Dungeons as number[] | undefined)?.[index] ?? 0, 0, 20)
}

function fill(player: PlayerModel) {
  plans.value = sequence(5).map((index) => {
    const pet = getStrongestPet(getHabitatPets(player, index))?.Pet ?? 0

    return {
      pet,
      next: getNextHabitat(player, index),
      changes: [createChange(pet)]
    }
  })

  hoveredHabitat.value = null

  petSimulator.forgetChances()
}

function synchronize(player: PlayerModel) {
  for (const [index, entry] of plans.value.entries()) {
    const pets = getHabitatPets(player, index)
    const pet = entry.changes.at(-1)?.pet ?? entry.pet
    const next = getNextHabitat(player, index)

    entry.changes = entry.changes.slice(Math.max(0, next - entry.next)).map((change) => dropReachedValues(change, pets[change.pet]))
    entry.next = next

    if (entry.changes.length === 0) {
      entry.changes.push(createChange(pet))
    }
  }
}

function clear() {
  plans.value = sequence(5).map(createPlan)

  hoveredHabitat.value = null

  petSimulator.forgetChances()
}

async function simulateLogged(iterations: number, target: SimulatorLogTarget) {
  if (!isReady(activePet.value)) return

  await petSimulator.simulateLogged(activePet.value, activeHabitat.value, iterations, target)
}
</script>
