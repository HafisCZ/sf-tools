<template>
  <span :class="COLOR_CLASSES[props.color]" aria-hidden="true">&bull;</span>
</template>

<script setup lang="ts">
defineOptions({
  name: 'SFPing'
})

const props = defineProps<{
  /**
   * Colour of the dot
   */
  color: 'blue' | 'red' | 'green' | 'accent'
}>()

const COLOR_CLASSES = {
  blue: 'text-[color:lightblue]',
  red: 'text-danger',
  green: 'text-success',
  accent: 'text-accent'
}
</script>
