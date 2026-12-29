<template>
  <GlassPane>
    <div class="grid grid-cols-3 gap-3.5 p-4">
      <SFNumber ref="level-ref" v-model="level" :label="localize.global('general.level')" placeholder="1 - 200" required :min="1" :max="200" :step="1" centered />
      <SFNumber ref="pack-ref" v-model="pack" :label="localize('editor.pack.title')" placeholder="0 - 20" :min="0" :max="20" :step="1" centered />
      <SFSelect ref="gladiator-ref" v-model="gladiator" :label="localize.global('editor.gladiator')" :options="gladiatorOptions" search />
      <SFNumber ref="at100-ref" v-model="at100" :label="localize('editor.at100.title')" placeholder="0 - 20" :min="0" :max="20" :step="1" centered />
      <SFNumber ref="at150-ref" v-model="at150" :label="localize('editor.at150.title')" placeholder="0 - 20" :min="0" :max="20" :step="1" centered />
      <SFNumber ref="at200-ref" v-model="at200" :label="localize('editor.at200.title')" placeholder="0 - 20" :min="0" :max="20" :step="1" centered />
    </div>

    <div v-show="props.model" class="grid grid-cols-3 gap-3.5 border-t border-line p-4">
      <SFInput v-for="stat in stats" :key="stat.label" :model-value="stat.value" :label="stat.label" readonly class="bg-transparent! text-center text-white/75!" />
    </div>
  </GlassPane>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import SFInput from '@library/SFInput.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import { useEditDetection } from '@utils/edits'
import { useLocalize } from '@utils/localization'
import { sequence } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import GlassPane from '~/pages/components/GlassPane.vue'
import { CONFIG, type SimulatorModel } from '~/sim/workers/base'
import { type SimulatorPet } from '~/sim/workers/pets'
import { formatPetStats, getPetName, type PetPick } from '../pets'

defineOptions({
  name: 'PetEditor'
})

const props = defineProps<{
  /**
   * Element and pet picked for this side
   */
  pet: PetPick
  /**
   * Simulator model whose stats are shown
   */
  model?: SimulatorModel | null
  /**
   * Shows the skip chance, damage and critical values of the model
   */
  fightStats?: boolean
}>()

const emit = defineEmits<{
  /**
   * A field was changed by hand
   */
  change: []
}>()

defineExpose({
  read,
  fill,
  get isValid() {
    return isValid.value
  }
})

const localize = useLocalize('pets')

const level = ref<number | null>(null)
const at100 = ref<number | null>(null)
const at150 = ref<number | null>(null)
const at200 = ref<number | null>(null)
const pack = ref<number | null>(null)
const gladiator = ref(0)

const { markFilled } = useEditDetection(
  () => [level.value, at100.value, at150.value, at200.value, pack.value, gladiator.value],
  () => emit('change')
)

const isValid = useComponentValidation(useTemplateRef('level-ref'), useTemplateRef('at100-ref'), useTemplateRef('at150-ref'), useTemplateRef('at200-ref'), useTemplateRef('pack-ref'), useTemplateRef('gladiator-ref'))

const gladiatorOptions = computed(() => [{ value: 0, label: localize.global('general.none') }, ...sequence(15, 1).map((value) => ({ value, label: `${value} (${100 * value * CONFIG.General.CritGladiatorBonus}%)` }))])

const stats = computed(() => {
  const values = props.model ? formatPetStats(props.model, props.fightStats ? 'all' : 'basic') : null

  return [
    { label: localize.global('general.class'), value: values?.class ?? '-' },
    { label: localize.global('general.health'), value: values?.health ?? '-' },
    { label: localize('editor.attribute'), value: values?.attribute ?? '-' },
    { label: localize('editor.defense'), value: values?.defense ?? '-' },
    { label: localize.global('general.attribute5'), value: values?.luck ?? '-' },
    { label: localize('editor.skip'), value: values?.skip ?? '-' },
    { label: localize('editor.crit'), value: values?.chance ?? '-' },
    { label: localize.global('general.damage'), value: values?.damage ?? '-' },
    { label: localize('editor.critical_bonus'), value: values?.critical ?? '-' }
  ]
})

function read(): SimulatorPet {
  return {
    Type: props.pet.Type,
    Pet: props.pet.Pet,
    Boss: 0,
    Level: level.value ?? 0,
    At100: at100.value ?? 0,
    At150: at150.value ?? 0,
    At200: at200.value ?? 0,
    Pack: pack.value ?? 0,
    Gladiator: gladiator.value,
    Name: getPetName(props.pet)
  }
}

function fill(data: SimulatorPet | null) {
  level.value = data?.Level || null
  at100.value = data?.At100 ?? null
  at150.value = data?.At150 ?? null
  at200.value = data?.At200 ?? null
  pack.value = data?.Pack ?? null
  gladiator.value = data?.Gladiator ?? 0

  markFilled()
}
</script>
