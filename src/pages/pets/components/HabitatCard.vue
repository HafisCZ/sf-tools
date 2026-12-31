<template>
  <GlassPane>
    <article class="@container rounded-lg" :class="{ 'bg-white/10': props.active }" @mouseenter="emit('activate')" @focusin="emit('activate')">
      <div class="grid grid-cols-[143px_minmax(0,1fr)_auto] items-center @max-[680px]:grid-cols-[143px_minmax(0,1fr)]">
        <HabitatTile :type="props.type" :habitat="props.habitat" :status="props.status" :clickable="props.removable" @pick="emit('remove')" />
        <div class="min-w-0 self-end @max-[680px]:order-last @max-[680px]:col-span-2">
          <slot />
        </div>
        <span class="flex h-30 w-32 items-end justify-end self-start pr-4 pb-3 text-xl leading-9.5 font-bold whitespace-nowrap tabular-nums transition-opacity @max-[680px]:w-auto @max-[680px]:items-center @max-[680px]:pb-0" :class="[props.chance ? 'text-white' : 'text-muted', { 'opacity-45': props.outdated }]">
          {{ props.chance === null ? '-' : formatPetChance(props.chance) }}
        </span>
      </div>
    </article>
  </GlassPane>
</template>

<script setup lang="ts">
import GlassPane from '~/pages/components/GlassPane.vue'
import { formatPetChance, type HabitatStatus } from '../pets'
import HabitatTile from './HabitatTile.vue'

defineOptions({
  name: 'HabitatCard'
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
   * Win chance in percent, null shows a dash
   */
  chance: number | null
  /**
   * Dims the win chance
   */
  outdated: boolean
  /**
   * Highlights the card
   */
  active: boolean
  /**
   * Makes the habitat clickable to close the fight
   */
  removable: boolean
}>()

const emit = defineEmits<{
  /**
   * The card was hovered or focused
   */
  activate: []
  /**
   * The habitat was clicked
   */
  remove: []
}>()

defineSlots<{
  /**
   * Content between the habitat and the win chance
   */
  default?(): unknown
}>()
</script>
