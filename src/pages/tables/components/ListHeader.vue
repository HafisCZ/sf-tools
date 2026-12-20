<template>
  <div class="sticky top-[50px] z-10 -mx-4 -mt-7 bg-page bg-cover px-4 py-7 shadow-[inset_0_-1px_0_var(--color-line)]" :style="{ backgroundImage: `${HEADER_SHADE}, url(${props.image})`, backgroundPosition: '50% 35%' }">
    <div class="px-6" :style="{ maxWidth: '1600px', marginInline: 'auto' }">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({
  name: 'ListHeader'
})

const props = defineProps<{
  /**
   * Address of the picture behind the header
   */
  image: string
}>()

defineSlots<{
  /**
   * Content of the header
   */
  default: () => unknown
}>()

const HEADER_SHADE = 'linear-gradient(0deg, var(--color-page) 0%, transparent 70%), linear-gradient(90deg, color-mix(in srgb, var(--color-page) 80%, transparent) 0%, color-mix(in srgb, var(--color-page) 55%, transparent) 50%, color-mix(in srgb, var(--color-page) 40%, transparent))'
</script>
