<template>
  <button
    type="button"
    class="relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-md border px-2 py-2.5 text-center outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent enabled:cursor-pointer disabled:cursor-not-allowed sm:h-[62px] sm:flex-row sm:justify-start sm:py-0 sm:pr-3 sm:pl-18 sm:text-left max-sm:gap-0.5 max-sm:px-0.5 max-sm:py-2 max-sm:text-xs"
    :class="props.selected ? 'border-accent bg-linear-to-r from-accent/20 to-accent/5' : 'border-line bg-surface enabled:hover:bg-surface-hover'"
    :aria-pressed="props.selected"
    :disabled="props.disabled"
  >
    <img :src="props.icon" alt="" class="size-7 shrink-0 sm:absolute sm:-top-2.5 sm:-left-3.5 sm:size-19" :class="iconClass" />
    <span class="relative min-w-0 font-bold" :class="[props.selected ? 'text-accent' : 'text-body', { 'opacity-45': props.disabled }]">{{ props.title }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'

defineOptions({
  name: 'CaptureModeCard'
})

const props = defineProps<{
  /**
   * Picture bleeding off the left edge
   */
  icon: string
  /**
   * Name of the mode
   */
  title: string
  /**
   * Highlights the card
   */
  selected?: boolean
  /**
   * Greys the card out and blocks clicks
   */
  disabled?: boolean
}>()

const iconClass = computed(() => {
  if (props.disabled) return 'opacity-15 grayscale'

  return props.selected ? 'opacity-90' : 'opacity-40 grayscale-55'
})
</script>
