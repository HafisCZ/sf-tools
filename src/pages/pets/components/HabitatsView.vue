<template>
  <div class="flex flex-col gap-5">
    <ElementStrip v-model="type" :elements="elements" />

    <div class="grid grid-cols-[372px_minmax(0,1fr)] items-start gap-5 max-[820px]:grid-cols-[minmax(0,1fr)]">
      <GlassPane :aria-label="localize('habitats.stats')">
        <PetStats class="px-4 pt-3.5 pb-4" :pet-name="getPetName(activePet)" :habitat-name="getPetName(activeHabitat)" :pet="stats.pet" :habitat="stats.habitat" />
      </GlassPane>

      <section class="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-1.5" :aria-label="localize('habitats.list')">
        <SFParagraph v-if="!props.player || plan.next < 19" class="col-span-full mb-1 text-white/75">{{ localize('habitats.hint') }}</SFParagraph>
        <template v-for="entry in habitats" :key="`${type}-${entry.habitat}`">
          <HabitatCard
            v-if="entry.fight"
            class="col-span-full"
            :type="type"
            :habitat="entry.habitat"
            :status="entry.status"
            :chance="entry.fight.chance"
            :outdated="entry.fight.isOutdated"
            :active="entry.habitat === activeHabitat.Pet"
            :removable="isRemovable(entry.habitat)"
            @activate="hoveredHabitat = entry.habitat"
            @remove="removeHabitat(entry.habitat)"
          >
            <HabitatChange ref="changeRows" v-model="plan.changes[entry.fight.step]" :type="type" :habitat="entry.habitat" :levels="savedLevels" :values="getValues(type, entry.habitat)" />
          </HabitatCard>
          <HabitatTile v-else :type="type" :habitat="entry.habitat" :status="entry.status" :clickable="!props.player || entry.habitat > plan.next" @pick="addHabitat(entry.habitat)" />
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SFParagraph from '@library/SFParagraph.vue'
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
import { applyPetChanges, createHabitat, dropReachedValues, formatPetStats, getHabitatPets, getPetName, getStrongestPet, removePetChange, type HabitatStatus, type PetChange, type PetStatsText } from '../pets'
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

const isValid = useComponentValidation(changeRows)

const plan = computed(() => plans.value[type.value])

const savedPets = computed(() => sequence(5).map((index) => (props.player ? getHabitatPets(props.player, index) : [])))

const savedLevels = computed(() => (props.player ? savedPets.value[type.value].map((pet) => pet.Level) : undefined))

const petSimulator = usePetSimulator({
  matches: listMatches,
  run: () => (isValid.value ? props.run : null)
})

const elements = computed(() =>
  plans.value.map((entry, index) => {
    const habitat = entry.changes.at(0)?.habitat ?? entry.next

    return {
      type: index,
      pet: getFighter(index, habitat).Pet,
      habitat,
      ...petSimulator.getResult(`${index}-${habitat}`)
    }
  })
)

const fights = computed(() =>
  plan.value.changes.map((change, step) => ({
    step,
    habitat: change.habitat,
    ...petSimulator.getResult(`${type.value}-${change.habitat}`)
  }))
)

const habitats = computed(() =>
  sequence(20).map((habitat) => ({
    habitat,
    status: getStatus(habitat),
    fight: fights.value.find((fight) => fight.habitat === habitat)
  }))
)

const activeHabitat = computed(() => {
  const hovered = fights.value.find((fight) => fight.habitat === hoveredHabitat.value)

  return createHabitat({ Type: type.value, Pet: hovered?.habitat ?? plan.value.changes.at(0)?.habitat ?? Math.min(plan.value.next, 19) })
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
    changes: []
  }
}

function createChange(habitat: number, pet: number): PetChange {
  return {
    habitat,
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

function getValues(index: number, habitat: number) {
  const entry = plans.value[index]
  const pets = savedPets.value[index]
  const saved = pets.at(entry.pet)

  const base = {
    pet: entry.pet,
    level: saved?.Level || 1,
    pack: saved?.Pack || 1,
    at100: saved?.At100 ?? 0,
    gladiator: saved?.Gladiator ?? 0
  }

  return applyPetChanges(
    base,
    entry.changes.filter((change) => change.habitat <= habitat),
    pets.map((pet) => pet.Level)
  )
}

function getFighter(index: number, habitat: number): SimulatorPet {
  const values = getValues(index, habitat)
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
      const changes = index === type.value ? entry.changes : entry.changes.slice(0, 1)

      return changes.map((change) => createMatch(index, change.habitat))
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

function isRemovable(habitat: number) {
  return !props.player || habitat !== plan.value.next
}

function removeHabitat(habitat: number) {
  plan.value.changes = removePetChange(plan.value.changes, habitat)
}

function addHabitat(habitat: number) {
  const earlier = plan.value.changes.filter((change) => change.habitat < habitat)
  const later = plan.value.changes.filter((change) => change.habitat > habitat)

  plan.value.changes = [...earlier, createChange(habitat, earlier.at(-1)?.pet ?? plan.value.pet), ...later]
}

function getNextHabitat(player: PlayerModel, index: number) {
  return clamp((player.Pets?.Dungeons as number[] | undefined)?.[index] ?? 0, 0, 20)
}

function fill(player: PlayerModel) {
  plans.value = sequence(5).map((index) => {
    const pet = getStrongestPet(getHabitatPets(player, index))?.Pet ?? 0
    const next = getNextHabitat(player, index)

    return {
      pet,
      next,
      changes: next < 20 ? [createChange(next, pet)] : []
    }
  })

  hoveredHabitat.value = null

  petSimulator.forgetChances()
}

function synchronize(player: PlayerModel) {
  for (const [index, entry] of plans.value.entries()) {
    const pets = getHabitatPets(player, index)
    const next = getNextHabitat(player, index)
    const pet = entry.changes.filter((change) => change.habitat <= next).at(-1)?.pet ?? entry.pet

    entry.changes = entry.changes.filter((change) => change.habitat >= next).map((change) => dropReachedValues(change, pets[change.pet]))
    entry.next = next

    if (next < 20 && entry.changes.at(0)?.habitat !== next) {
      entry.changes.unshift(createChange(next, pet))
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
