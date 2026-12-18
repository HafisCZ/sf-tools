<template>
  <nav class="-ml-2 flex min-w-0 items-center gap-0.5" :aria-label="localize('path')">
    <template v-for="(step, index) in props.steps" :key="index">
      <SFIcon v-if="index > 0" name="chevron-right" class="shrink-0 text-[9px] text-muted" />
      <SFButton variant="ghost" class="min-h-0! min-w-0 px-1.5! py-1!" :class="index === props.steps.length - 1 ? 'shrink text-white!' : 'shrink-0 text-muted!'" :aria-current="index === props.steps.length - 1 || undefined" @click="emit('select', step.selection)">
        <span class="truncate">{{ step.label }}</span>
      </SFButton>
    </template>
  </nav>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import type { SelectionStep, TableSelection } from '~/xun/editor/types'

defineOptions({
  name: 'SelectionPath'
})

const props = defineProps<{
  /**
   * What is selected and what it is in, starting with the table
   */
  steps: SelectionStep[]
}>()

const emit = defineEmits<{
  /**
   * A step was clicked, null is the whole table
   */
  select: [selection: TableSelection | null]
}>()

const localize = useLocalize('tables')
</script>
