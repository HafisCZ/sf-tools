<template>
  <div class="relative isolate size-11 shrink-0">
    <div v-for="layer in layers" :key="layer.x" class="absolute inset-0 isolate" :class="{ 'mix-blend-screen': layer !== BUILDING }" :style="{ opacity: layer.opacity, transform: `translate(${layer.x}%, ${layer.y}%) scale(${layer.scale})` }">
      <img :src="props.image" alt="" class="size-full" :class="{ 'brightness-175 grayscale': isMaterial }" />
      <div v-if="isMaterial" class="absolute inset-0 mix-blend-multiply" :class="props.upgrade === 4 ? 'bg-[#e6e6e6]' : 'bg-[#ffd200]'" :style="{ mask: `url(${props.image}) center / 100% 100%` }"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

defineOptions({
  name: 'BuildingPicture'
})

const props = defineProps<{
  image: string
  upgrade: number
}>()

const BUILDING = { x: 0, y: 0, scale: 1, opacity: 1 }

const GHOSTS = [
  { x: 21, y: -8, scale: 0.92, opacity: 0.1 },
  { x: 18, y: -7, scale: 0.92, opacity: 0.2 },
  { x: 15, y: -5, scale: 0.92, opacity: 0.4 },
  { x: 9, y: -3, scale: 0.92, opacity: 0.6 }
]

const layers = computed(() => (props.upgrade === 1 || props.upgrade > 2 ? [...GHOSTS, BUILDING] : [BUILDING]))

const isMaterial = computed(() => props.upgrade > 1)
</script>
