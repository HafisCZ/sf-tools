<template>
  <li role="none">
    <SFButton variant="ghost" block role="menuitem" class="justify-start! gap-2! px-2.5! py-1.5! text-sm! font-normal!" :class="{ 'bg-accent-tint!': props.active }" :data-selected="props.active ? '' : undefined" @click="emit('select', $event)">
      <span class="flex w-4 shrink-0 justify-center text-muted">
        <SFIcon v-if="props.icon" :name="props.icon" />
        <span v-else-if="props.dot" class="size-1.5 rounded-xs" :style="{ background: props.dot }" />
      </span>
      <span class="min-w-0 flex-1 truncate text-left">
        <slot>{{ props.label }}</slot>
      </span>
      <span v-if="props.swatch" class="size-3 shrink-0 rounded-xs border border-white/35" :style="{ background: props.swatch }" />
      <img v-else-if="imageUrl" :src="imageUrl" alt="" class="size-5 shrink-0 object-contain" />
      <span v-else-if="props.value" class="max-w-32 shrink-0 truncate text-faint">{{ props.value }}</span>
    </SFButton>
  </li>
</template>

<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import type { IconName } from '@utils/icons'
import { getPictureUrl } from '~/playa/pictures'

defineOptions({
  name: 'ValueListItem'
})

const props = defineProps<{
  /**
   * Name of the entry
   */
  label?: string
  /**
   * Icon in front of the name
   */
  icon?: IconName
  /**
   * Color of the small square in front of the name, used without an icon
   */
  dot?: string
  /**
   * Color shown at the end of the row
   */
  swatch?: string
  /**
   * Picture shown at the end of the row
   */
  image?: string
  /**
   * Text shown at the end of the row, like the value of the first row
   */
  value?: string
  /**
   * Marks the entry as the current or preferred one
   */
  active?: boolean
}>()

const emit = defineEmits<{
  /**
   * The entry was clicked
   */
  select: [event: MouseEvent]
}>()

defineSlots<{
  /**
   * Shown in place of the name
   */
  default?(): unknown
}>()

const imageUrl = shallowRef<string>()

const IMAGE_SIZE = 20

watch(
  () => props.image,
  async (image) => {
    const url = image ? await getPictureUrl(image, IMAGE_SIZE) : undefined

    if (image === props.image) {
      imageUrl.value = url
    }
  },
  { immediate: true }
)
</script>
