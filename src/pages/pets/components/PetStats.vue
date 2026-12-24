<template>
  <div class="flex flex-col gap-1.5">
    <div class="mb-0.5 grid grid-cols-[100px_minmax(0,1fr)_minmax(0,1fr)] gap-2 text-center font-bold text-white">
      <span class="col-start-2 truncate">{{ props.petName }}</span>
      <span class="truncate">{{ props.habitatName }}</span>
    </div>
    <div v-for="row in rows" :key="row.key" class="grid grid-cols-[100px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
      <span class="font-bold text-white">{{ row.label }}</span>
      <SFInput :model-value="props.pet[row.key]" :aria-label="`${props.petName}, ${row.label}`" size="sm" readonly class="bg-transparent! text-center text-white/75!" />
      <SFInput :model-value="props.habitat[row.key]" :aria-label="`${props.habitatName}, ${row.label}`" size="sm" readonly class="bg-transparent! text-center text-white/75!" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFInput from '@library/SFInput.vue'
import { useLocalize } from '@utils/localization'
import { type PetStatsText } from '../pets'

defineOptions({
  name: 'PetStats'
})

const props = defineProps<{
  /**
   * Heading of the first column
   */
  petName: string
  /**
   * Heading of the second column
   */
  habitatName: string
  /**
   * Values of the first column
   */
  pet: PetStatsText
  /**
   * Values of the second column
   */
  habitat: PetStatsText
}>()

const localize = useLocalize('pets')

const rows = computed((): { key: keyof PetStatsText; label: string }[] => [
  { key: 'class', label: localize.global('general.class') },
  { key: 'level', label: localize.global('general.level') },
  { key: 'health', label: localize.global('general.health') },
  { key: 'attribute', label: localize('editor.attribute') },
  { key: 'defense', label: localize('editor.defense') },
  { key: 'luck', label: localize.global('general.attribute5') },
  { key: 'skip', label: localize('editor.skip') },
  { key: 'chance', label: localize('editor.crit') },
  { key: 'damage', label: localize.global('general.damage') },
  { key: 'critical', label: localize('editor.critical_bonus') }
])
</script>
