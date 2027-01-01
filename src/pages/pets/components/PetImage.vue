<template>
  <span class="relative block shrink-0">
    <img :src="getPetImageUrl(props.pet)" alt="" class="object-contain" :class="[IMAGE_CLASSES[props.size], { 'opacity-40 grayscale': props.missing }]" />
    <img :src="getClassImageUrl(petClass)" :alt="localize(`class${petClass}`)" class="absolute -bottom-0.5 max-w-none" :class="ICON_CLASSES[props.size]" />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocalize } from '@utils/localization'
import { getClassImageUrl } from '@utils/utils'
import { PetModel } from '~/sim/workers/pets'
import { getPetImageUrl, type PetPick } from '../pets'

defineOptions({
  name: 'PetImage'
})

const props = defineProps<{
  /**
   * Pet shown with the icon of its class
   */
  pet: PetPick
  /**
   * Size of the picture: 30, 40, 48 or 52 pixels
   */
  size: 'sm' | 'md' | 'lg' | 'xl'
  /**
   * Shows the pet in gray, the class icon keeps its color
   */
  missing?: boolean
}>()

const IMAGE_CLASSES = {
  sm: 'size-7.5',
  md: 'size-10',
  lg: 'size-12',
  xl: 'size-13'
}

const ICON_CLASSES = {
  sm: '-right-[9px] size-4.5',
  md: '-right-[15px] size-5.5',
  lg: '-right-[13px] size-6',
  xl: '-right-[13px] size-6'
}

const localize = useLocalize('general')

const petClass = computed(() => PetModel.getClass(props.pet.Type, props.pet.Pet))
</script>
