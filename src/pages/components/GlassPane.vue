<template>
  <section class="min-w-0 rounded-lg border border-white/12 bg-page/66 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_8px_32px_rgb(0_0_0/0.35)] backdrop-blur-[18px] backdrop-saturate-125">
    <slot />
  </section>
</template>

<script setup lang="ts">
defineOptions({
  name: 'GlassPane'
})

defineSlots<{
  /**
   * Content of the pane
   */
  default(): unknown
}>()
</script>
