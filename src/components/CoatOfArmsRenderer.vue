<template>
  <canvas v-if="coatOfArms" ref="canvas-ref" :width="pixelSize" :height="pixelSize" aria-hidden="true" class="aspect-square w-full" />
  <img v-else src="/res/group.png" alt="" class="aspect-square w-full object-contain p-[8%]" />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { COAT_OF_ARMS_SIZE, drawCoatOfArms, getCoatOfArms, loadCoatOfArmsImages, type CoatOfArmsSource } from '~/playa/coats-of-arms'

defineOptions({
  name: 'CoatOfArmsRenderer'
})

const props = defineProps<{
  /**
   * Guild whose coat of arms is drawn, it fills the width of the root element. Guilds without one get the generic guild picture
   */
  data: CoatOfArmsSource
}>()

const canvasElement = useTemplateRef<HTMLCanvasElement>('canvas-ref')

const pixelSize = shallowRef(COAT_OF_ARMS_SIZE)

// The name is unreadable on smaller pictures
const NAME_MIN_SIZE = 64

let drawCount = 0

// The canvas is drawn at its real screen size, the browser shrinking a bigger canvas leaves jagged edges
const resizeObserver = new ResizeObserver(([entry]) => {
  pixelSize.value = Math.max(1, Math.round(entry.contentBoxSize[0].inlineSize * window.devicePixelRatio))
})

const coatOfArms = computed(() => getCoatOfArms(props.data))

watch(canvasElement, (element, previousElement) => {
  if (previousElement) {
    resizeObserver.unobserve(previousElement)
  }

  if (element) {
    resizeObserver.observe(element)
  }
})

watch(
  [canvasElement, coatOfArms, pixelSize],
  async ([canvas, value, size]) => {
    if (!canvas || !value) return

    const current = ++drawCount
    const images = await loadCoatOfArmsImages(value)

    if (current === drawCount) {
      drawCoatOfArms(canvas, value, images, size >= NAME_MIN_SIZE * window.devicePixelRatio)
    }
  },
  { immediate: true, flush: 'post' }
)

onBeforeUnmount(() => {
  resizeObserver.disconnect()
})
</script>
