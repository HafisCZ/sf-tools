<template>
  <div class="relative min-w-0">
    <SFIcon :name="props.icon" class="pointer-events-none absolute top-1/2 left-2.5 z-1 -translate-y-1/2 text-xs text-muted" />
    <SFNumber v-model="modelValue" size="sm" class="pl-7.5!" :min="props.min ?? 0" :suffix="props.suffix ?? 'px'" :placeholder="props.placeholder" :aria-label="props.label" :title="props.label" />
  </div>
</template>

<script setup lang="ts">
import SFIcon from '@library/SFIcon.vue'
import SFNumber from '@library/SFNumber.vue'
import { type IconName } from '@utils/icons'

defineOptions({
  name: 'NumberInput'
})

const props = defineProps<{
  /**
   * Icon inside the field at its start, telling what the number is
   */
  icon: IconName
  /**
   * Name of the number, for screen readers and the tooltip
   */
  label: string
  /**
   * Shown while the field is empty, like the value it falls back to
   */
  placeholder?: string
  /**
   * Smallest value, 0 when not set
   */
  min?: number
  /**
   * Unit at the end of the field, px when not set
   */
  suffix?: string
}>()

const modelValue = defineModel<number | null>({ required: true })
</script>
