<template>
  <div class="grid grid-cols-[minmax(0,2.1fr)_repeat(4,minmax(0,1fr))] items-start gap-x-2.5 gap-y-1 py-3 pl-4 @max-[680px]:gap-y-2.5 @max-[680px]:grid-cols-2 @max-[680px]:px-3.5 @max-[680px]:pb-4">
    <SFHeading level="5" class="col-span-full">{{ localize('habitats.fight_with') }}</SFHeading>
    <div class="flex min-w-0 flex-col gap-1.5 @max-[680px]:col-span-2">
      <span class="font-bold text-white">{{ localize('editor.pet') }}</span>
      <PetSelector :model-value="{ Type: props.type, Pet: change.pet }" :element="props.type" :levels="props.levels" :unlocked="getUnlockedPetCount(props.habitat)" size="sm" @update:model-value="pickPet" />
    </div>
    <SFNumber
      v-for="field in fields"
      :key="field.key"
      ref="field-refs"
      :model-value="change[field.key]"
      :label="field.label"
      :placeholder="String(props.values[field.key])"
      :disabled="change[field.key] === null && props.values[field.key] >= field.max"
      :min="change[field.key] === null ? props.values[field.key] : 0"
      :max="field.max"
      :step="1"
      validation-trigger="immediate"
      centered
      class="disabled:cursor-not-allowed disabled:opacity-45"
      @update:model-value="change = { ...change, [field.key]: $event }"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import SFNumber from '@library/SFNumber.vue'
import { useLocalize } from '@utils/localization'
import { useComponentValidation } from '@utils/validations'
import { getUnlockedPetCount, type PetChange, type PetPick, type PetValues } from '../pets'
import PetSelector from './PetSelector.vue'

defineOptions({
  name: 'HabitatChange'
})

const props = defineProps<{
  /**
   * Element of the offered pets
   */
  type: number
  habitat: number
  /**
   * Level of every pet of the element shown in the pet selector
   */
  levels?: number[]
  /**
   * Values after the change, shown in gray in the fields that are not filled in
   */
  values: PetValues
}>()

const change = defineModel<PetChange>({ required: true })

defineExpose({
  get isValid() {
    return isValid.value
  }
})

const localize = useLocalize('pets')

const isValid = useComponentValidation(useTemplateRef('field-refs'))

const fields = computed(() => [
  {
    key: 'level' as const,
    label: localize.global('general.level'),
    max: 100
  },
  {
    key: 'pack' as const,
    label: localize('editor.pack.title'),
    max: getUnlockedPetCount(props.habitat)
  },
  {
    key: 'at100' as const,
    label: localize('editor.pets_at_100'),
    max: props.values.pack
  },
  {
    key: 'gladiator' as const,
    label: localize.global('editor.gladiator'),
    max: 15
  }
])

function pickPet(pet: PetPick) {
  change.value = {
    ...change.value,
    pet: pet.Pet,
    level: null
  }
}
</script>
