<template>
  <div class="flex shrink-0 gap-0.5" role="group">
    <SFButton v-for="option in props.options" :key="option.value" variant="ghost" class="size-8! min-h-0! rounded-md! border-0! p-0!" :class="getClass(option.value)" :aria-pressed="option.value === shown" :aria-label="option.label" :title="option.label" @click="emit('pick', option.value)">
      <SFIcon :name="option.image" />
    </SFButton>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import { type IconName } from '@utils/icons'

type IconToggle = {
  value: string
  label: string
  image: IconName
}

defineOptions({
  name: 'IconToggles'
})

const props = defineProps<{
  /**
   * The buttons, each an icon with its name
   */
  options: IconToggle[]
  /**
   * The value set here, null when it comes from somewhere else
   */
  value: string | null
  /**
   * The value it comes from where nothing is set here
   */
  inherited?: string | null
}>()

const emit = defineEmits<{
  /**
   * A button was clicked, with its value
   */
  pick: [value: string]
}>()

const shown = computed(() => props.value ?? props.inherited ?? null)

function getClass(value: string) {
  if (value !== shown.value) {
    return 'text-muted!'
  }

  return value === props.value ? 'bg-accent/10! text-accent!' : 'bg-tint-strong! text-white!'
}
</script>
