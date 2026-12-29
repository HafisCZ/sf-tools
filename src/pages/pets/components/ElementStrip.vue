<template>
  <GlassPane role="group" :aria-label="localize('habitats.elements')" class="grid grid-cols-5 divide-x divide-white/12 overflow-hidden max-[820px]:-mx-4 max-[820px]:flex max-[820px]:overflow-x-auto max-[820px]:rounded-none max-[820px]:border-x-0">
    <button
      v-for="element in props.elements"
      :key="element.type"
      type="button"
      class="flex min-w-0 cursor-pointer flex-col items-stretch px-2.5 pt-2.5 pb-2.5 text-center outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent max-[820px]:w-52 max-[820px]:shrink-0"
      :class="element.type === selected ? 'bg-white/10' : 'transition hover:bg-white/5'"
      :style="{ boxShadow: element.type === selected ? `inset 0 -3px ${PET_ELEMENTS[element.type].color}` : undefined }"
      :aria-pressed="element.type === selected"
      @click="selected = element.type"
    >
      <span v-if="element.habitat < 20" class="grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)] gap-1.5 text-xs text-muted">
        <span class="flex min-w-0 flex-col items-center gap-1">
          <img :src="getPetImageUrl({ Type: element.type, Pet: element.pet })" alt="" class="size-12 object-contain" />
          <span class="h-4 max-w-full truncate">{{ getPetName({ Type: element.type, Pet: element.pet }) }}</span>
        </span>
        <span class="leading-12">{{ localize('habitats.versus') }}</span>
        <span class="flex min-w-0 flex-col items-center gap-1">
          <img :src="getPetImageUrl({ Type: element.type, Pet: element.habitat })" alt="" class="size-12 object-contain" />
          <span class="h-4 max-w-full truncate">{{ getPetName({ Type: element.type, Pet: element.habitat }) }}</span>
        </span>
      </span>
      <span v-else class="flex h-17 items-center justify-center text-3xl" :class="PET_ELEMENTS[element.type].text">
        <SFIcon name="check" />
      </span>
      <span class="mt-1 flex items-baseline justify-center gap-2 font-bold">
        <span :class="PET_ELEMENTS[element.type].text">{{ localize.global(`general.pet_type${element.type}`) }}</span>
        <span class="text-base leading-6 whitespace-nowrap text-white tabular-nums transition-opacity" :class="{ 'opacity-45': element.isOutdated }">
          {{ element.habitat < 20 ? formatElementChance(element.chance) : '20 / 20' }}
        </span>
      </span>
    </button>
  </GlassPane>
</template>

<script setup lang="ts">
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import GlassPane from '~/pages/components/GlassPane.vue'
import { formatPetChance, getPetImageUrl, getPetName, PET_ELEMENTS } from '../pets'

defineOptions({
  name: 'ElementStrip'
})

const props = defineProps<{
  /**
   * Fight shown for every element
   */
  elements: {
    type: number
    pet: number
    habitat: number
    chance: number | null
    isOutdated: boolean
  }[]
}>()

const selected = defineModel<number>({ required: true })

const localize = useLocalize('pets')

function formatElementChance(chance: number | null) {
  return chance === null ? '-' : formatPetChance(chance)
}
</script>
