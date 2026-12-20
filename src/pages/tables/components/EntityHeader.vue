<template>
  <div class="sticky top-[50px] z-10 -mx-4 -mt-7 bg-cover bg-[center_35%]" :style="{ backgroundImage: `url(${props.image})` }">
    <div class="pointer-events-none absolute inset-0 bg-linear-to-b from-page/25 via-page/60 to-page" />
    <div class="relative z-1 mx-auto flex h-27 max-w-[1632px] items-center gap-4 px-10">
      <slot name="tile" />
      <div class="min-w-0 text-shadow-[0_2px_6px_rgb(0_0_0/0.7)]">
        <div class="flex items-baseline gap-2.5">
          <span class="text-sm leading-none font-bold text-[#7fc8e0] uppercase">{{ props.world }}</span>
          <span class="truncate text-xs leading-none text-muted">{{ props.identifier }}</span>
        </div>
        <SFHeading level="3" class="mt-1 truncate leading-tight">{{ props.name }}</SFHeading>
        <div class="mt-2 flex items-baseline gap-2.5">
          <slot name="details" />
        </div>
        <SFProgress :percent="props.percent" class="mt-1.5 w-80" />
      </div>
      <div class="mt-7 ml-auto shrink-0 self-start">
        <slot name="controls" />
      </div>
    </div>
    <div class="relative border-b border-line">
      <div class="mx-auto flex h-9 max-w-[1632px] items-center px-10">
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import SFHeading from '@library/SFHeading.vue'
import SFProgress from '@library/SFProgress.vue'

defineOptions({
  name: 'EntityHeader'
})

const props = defineProps<{
  /**
   * Address of the picture behind the header
   */
  image: string
  /**
   * World the guild or player is on
   */
  world: string
  /**
   * Name of the guild or player
   */
  name: string
  /**
   * How full the bar under the details is, from 0 to 100
   */
  percent: number
  /**
   * Identifier text next to the world
   */
  identifier: string
}>()

defineSlots<{
  /**
   * Picture tile in front of the name
   */
  tile?: () => unknown
  /**
   * Line of values under the name
   */
  details?: () => unknown
  /**
   * Scan selects and table dropdown at the end of the header
   */
  controls?: () => unknown
  /**
   * Start of the bottom row
   */
  footer?: () => unknown
}>()
</script>
