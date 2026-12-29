<template>
  <div>
    <div class="grid grid-cols-[minmax(0,1fr)_130px_minmax(0,1fr)] items-center gap-5 max-[820px]:grid-cols-[minmax(0,1fr)]">
      <GlassPane>
        <PetSelector :model-value="picks[0]" size="lg" @update:model-value="pickPet" />
      </GlassPane>
      <div class="flex flex-col items-center transition-opacity max-[820px]:-order-1" :class="{ 'opacity-45': result.isOutdated }">
        <span class="text-[28px] leading-8.5 font-bold tabular-nums" :class="result.chance === null ? 'text-muted' : 'text-white'">{{ result.chance === null ? '-' : formatPetChance(result.chance) }}</span>
        <span class="text-white/75">{{ localize.global('general.win_chance') }}</span>
      </div>
      <GlassPane>
        <PetSelector v-model="picks[1]" size="lg" />
      </GlassPane>
    </div>

    <div class="mt-3.5 grid grid-cols-2 gap-5 max-[820px]:grid-cols-[minmax(0,1fr)]">
      <PetEditor ref="editor-a-ref" :pet="picks[0]" :model="models[0]" :fight-stats="models[1] !== null" @change="emit('change')" />
      <PetEditor ref="editor-b-ref" :pet="picks[1]" :model="models[1]" :fight-stats="models[0] !== null" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useLocalize } from '@utils/localization'
import { type PlayerModel } from '~/core/models/player'
import GlassPane from '~/pages/components/GlassPane.vue'
import { simulatorConfig, type SimulatorLogTarget } from '~/sim/debug'
import { type PetMatch, usePetSimulator } from '~/sim/pets'
import { type SimulatorRun } from '~/sim/types'
import { CONFIG, type SimulatorModel } from '~/sim/workers/base'
import { PetModel } from '~/sim/workers/pets'
import { formatPetChance, getHabitatPets, getStrongestPet, type PetPick } from '../pets'
import PetEditor from './PetEditor.vue'
import PetSelector from './PetSelector.vue'

defineOptions({
  name: 'PetsView'
})

const props = defineProps<{
  /**
   * Character the left pet is filled from
   */
  player: PlayerModel | null
  /**
   * Threads and fights for every thread, null pauses the simulation
   */
  run: SimulatorRun | null
}>()

const emit = defineEmits<{
  /**
   * A field of the left pet was changed by hand
   */
  change: []
}>()

defineExpose({
  fill,
  synchronize,
  clear,
  simulateLogged
})

const localize = useLocalize('pets')

const picks = ref(createPicks())

const models = shallowRef<[SimulatorModel | null, SimulatorModel | null]>([null, null])

const editorA = useTemplateRef('editor-a-ref')
const editorB = useTemplateRef('editor-b-ref')

const petA = computed(() => (editorA.value?.isValid ? editorA.value.read() : null))
const petB = computed(() => (editorB.value?.isValid ? editorB.value.read() : null))

const petSimulator = usePetSimulator({
  matches: listMatches,
  run: () => props.run && { instances: props.run.instances, iterations: props.run.instances * props.run.iterations }
})

const result = computed(() => petSimulator.getResult('pets'))

watch([petA, petB, simulatorConfig], ([a, b, config]) => {
  CONFIG.set(config)

  const modelA = a && PetModel.getModel(a)
  const modelB = b && PetModel.getModel(b)

  modelA?.initialize(modelB ?? modelA)
  modelB?.initialize(modelA ?? modelB)

  models.value = [modelA, modelB]
})

function listMatches(): PetMatch[] {
  return petA.value && petB.value ? [{ id: 'pets', pet: petA.value, enemy: petB.value }] : []
}

function createPicks(): [PetPick, PetPick] {
  return [
    { Type: 0, Pet: 0 },
    { Type: 0, Pet: 0 }
  ]
}

function pickPet(pick: PetPick) {
  const isElementChanged = pick.Type !== picks.value[0].Type

  picks.value[0] = pick

  const pet = props.player ? getHabitatPets(props.player, pick.Type).at(pick.Pet) : undefined

  if (!editorA.value || !pet) return

  const current = editorA.value.read()

  editorA.value.fill(isElementChanged ? { ...pet, Gladiator: current.Gladiator } : { ...current, Level: pet.Level })
}

function fill(player: PlayerModel) {
  const pets = getHabitatPets(player, picks.value[0].Type)
  const pet = getStrongestPet(pets)

  if (pet) {
    picks.value[0] = {
      Type: pet.Type,
      Pet: pet.Pet
    }
  }

  editorA.value?.fill(pet ?? pets.at(picks.value[0].Pet) ?? null)
}

function synchronize(player: PlayerModel) {
  const pick = picks.value[0]

  editorA.value?.fill(getHabitatPets(player, pick.Type).at(pick.Pet) ?? null)
}

function clear() {
  picks.value = createPicks()

  editorA.value?.fill(null)
  editorB.value?.fill(null)

  petSimulator.forgetChances()
}

async function simulateLogged(iterations: number, target: SimulatorLogTarget) {
  if (!petA.value || !petB.value) return

  await petSimulator.simulateLogged(petA.value, petB.value, iterations, target)
}
</script>
