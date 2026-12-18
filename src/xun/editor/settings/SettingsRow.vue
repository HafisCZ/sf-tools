<template>
  <div class="grid grid-cols-[124px_minmax(0,1fr)] items-start gap-3">
    <span class="flex min-h-8.5 items-center gap-1 text-muted">
      {{ props.label }}
      <SFButton v-if="props.changed" variant="ghost" class="size-5! min-h-0! rounded! border-0! p-0! text-[10px]! text-accent!" :aria-label="localize('reset', { name: props.label })" :title="localize('reset', { name: props.label })" @click="emit('reset')">
        <SFIcon name="rotate-left" />
      </SFButton>
    </span>
    <div class="flex min-h-8.5 min-w-0 flex-wrap items-center justify-between gap-2 [&>div:not([role=group])]:min-w-0 [&>div:not([role=group])]:grow">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'

defineOptions({
  name: 'SettingsRow'
})

const props = defineProps<{
  /**
   * Name of the setting on the left
   */
  label: string
  /**
   * Set here instead of inherited, shows the reset button
   */
  changed?: boolean
}>()

const emit = defineEmits<{
  /**
   * The setting should go back to the inherited one
   */
  reset: []
}>()

defineSlots<{
  /**
   * Controls of the setting, they share the rest of the line
   */
  default(): unknown
}>()

const localize = useLocalize('tables')
</script>
