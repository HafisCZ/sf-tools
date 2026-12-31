<template>
  <GlassPane :aria-labelledby="titleId" class="px-3.5 py-3">
    <SFHeading :id="titleId" level="5" class="mb-2">{{ localize('habitats.choose') }}</SFHeading>
    <div class="grid grid-cols-10 gap-1 max-[820px]:grid-cols-5">
      <button
        v-for="habitat in sequence(20)"
        :key="habitat"
        type="button"
        class="flex min-w-0 cursor-pointer flex-col items-center gap-0.5 rounded-md py-1.5 text-[11px] leading-4 font-bold outline-none focus-visible:outline-2 focus-visible:outline-accent"
        :class="habitat === selected ? 'bg-white/14 text-white' : 'text-white/75 transition hover:bg-white/5'"
        :style="{ boxShadow: habitat === selected ? `inset 0 0 0 1px ${PET_ELEMENTS[props.type].color}` : undefined }"
        :aria-pressed="habitat === selected"
        @click="selected = habitat"
      >
        <img :src="getPetImageUrl({ Type: props.type, Pet: habitat })" alt="" class="size-12 object-contain" />
        <span class="max-w-full truncate">{{ habitat + 1 }}. {{ getPetName({ Type: props.type, Pet: habitat }) }}</span>
      </button>
    </div>
  </GlassPane>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import { useLocalize } from '@utils/localization'
import { sequence } from '@utils/utils'
import GlassPane from '~/pages/components/GlassPane.vue'
import { getPetImageUrl, getPetName, PET_ELEMENTS } from '../pets'

defineOptions({
  name: 'HabitatPicker'
})

const props = defineProps<{
  /**
   * Element of the offered habitats
   */
  type: number
}>()

const selected = defineModel<number>({ required: true })

const localize = useLocalize('pets')

const titleId = useId()
</script>
