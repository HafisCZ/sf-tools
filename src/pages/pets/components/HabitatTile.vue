<template>
  <div
    :tabindex="props.clickable ? undefined : 0"
    role="group"
    class="group relative h-30 rounded px-0.5 py-2 text-center text-[11px] leading-4 text-black outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    :class="{ 'opacity-60': props.status.owned }"
    :style="{ backgroundColor: PET_ELEMENTS[props.type].color }"
    :aria-labelledby="nameId"
  >
    <div class="flex h-full flex-col items-center justify-between transition-opacity duration-100 ease-linear group-hover:opacity-0 group-focus-visible:opacity-0 group-has-focus-visible:opacity-0">
      <span class="font-bold">
        <SFIcon :name="statusText.icon" class="mr-1 align-[-0.125em]" />
        {{ statusText.label }}
      </span>
      <img :src="getPetImageUrl(pick)" alt="" class="size-10" />
      <SFHeading :id="nameId" level="3" type="inherit" class="text-[13px]! leading-4!">{{ props.habitat + 1 }}. {{ getPetName(pick) }}</SFHeading>
      <span class="max-w-full truncate">
        <SFIcon v-if="timeIcon" :name="timeIcon" class="mr-1 align-[-0.125em]" />
        {{ localize.global(`general.location_${pet.location}`) }}
      </span>
    </div>
    <SFParagraph class="absolute inset-[7px] flex items-center justify-center text-[11px] leading-3.5 opacity-0 transition-opacity duration-100 ease-linear group-hover:opacity-100 group-focus-visible:opacity-100 group-has-focus-visible:opacity-100">
      {{ localize.global(`general.pet_requirement_${index}`) }}
    </SFParagraph>
    <button v-if="props.clickable" type="button" class="absolute inset-0 cursor-pointer rounded outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" :aria-labelledby="nameId" @click="emit('pick')" />
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFParagraph from '@library/SFParagraph.vue'
import { type IconName } from '@utils/icons'
import { useLocalize } from '@utils/localization'
import { formatDuration } from '@utils/utils'
import { PetData, type Pet } from '~/playa/pets'
import { getMonsterId, getPetImageUrl, getPetName, PET_ELEMENTS, type HabitatStatus } from '../pets'

defineOptions({
  name: 'HabitatTile'
})

const props = defineProps<{
  /**
   * Element of the habitat
   */
  type: number
  /**
   * Position of the habitat within its element, 0 to 19
   */
  habitat: number
  /**
   * Shows if the pet of the habitat is collected, or when it can be found
   */
  status: HabitatStatus
  /**
   * Makes the whole card a button
   */
  clickable?: boolean
}>()

const emit = defineEmits<{
  /**
   * The clickable card was clicked
   */
  pick: []
}>()

const localize = useLocalize('pets.calendar')

const nameId = useId()

const pick = computed(() => ({ Type: props.type, Pet: props.habitat }))

const index = computed(() => getMonsterId(pick.value) - 800)

const pet = computed(() => PetData[index.value])

const statusText = computed((): { icon: IconName; label: string } => {
  if (props.status.owned) {
    return { icon: 'check', label: localize('collected') }
  } else if (props.status.available) {
    return { icon: 'exclamation', label: localize('available') }
  } else if (props.status.waitTime === null) {
    return { icon: 'clock', label: localize.global(`general.events.${pet.value.event}`) }
  }

  return { icon: 'clock', label: formatDuration(props.status.waitTime, 2) }
})

const TIME_ICONS: Record<Pet['time'], IconName | undefined> = {
  any: undefined,
  day: 'sun',
  night: 'moon',
  witch: 'stopwatch'
}

const timeIcon = computed(() => TIME_ICONS[pet.value.time])
</script>
