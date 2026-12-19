<template>
  <button
    type="button"
    class="flex shrink-0 cursor-pointer items-center justify-center border-page bg-blue-500 text-white outline-none transition hover:bg-blue-400 focus-visible:bg-blue-400"
    :class="[props.large ? 'size-8 border-3 text-sm' : 'size-5.5 border-2 text-[10px]', props.square ? 'rounded-[5px]' : 'rounded-full']"
    :aria-label="props.label"
    :title="props.label"
  >
    <SFIcon name="plus" class="overflow-visible" />
  </button>
</template>

<script setup lang="ts">
import SFIcon from '@library/SFIcon.vue'

defineOptions({
  name: 'InsertButton'
})

const props = defineProps<{
  /**
   * What the button adds
   */
  label: string
  /**
   * Draws a bigger button
   */
  large?: boolean
  /**
   * Draws a square instead of a circle
   */
  square?: boolean
}>()
</script>
