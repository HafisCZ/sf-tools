<template>
  <SFTooltip position="top" fit-content>
    <button type="button" class="cursor-help font-bold text-white underline decoration-white/40 decoration-dotted underline-offset-4">{{ props.value }}</button>
    <template #content>
      <div v-if="props.formula.parts.length" class="flex flex-wrap items-start gap-x-1.5 gap-y-1 text-sm">
        <template v-for="(part, index) in [...props.formula.parts, '=', { value: props.value, label: props.label }]" :key="index">
          <span v-if="typeof part === 'string'" class="text-muted">{{ part }}</span>
          <span v-else class="flex flex-col">
            <span class="font-bold whitespace-nowrap text-white">{{ part.value }}</span>
            <span class="text-[11px] leading-tight text-muted">{{ part.label }}</span>
          </span>
        </template>
      </div>
      <div v-if="props.formula.note" class="border-line text-xs text-muted not-first:mt-2 not-first:border-t not-first:pt-2">{{ props.formula.note }}</div>
    </template>
  </SFTooltip>
</template>

<script setup lang="ts">
import SFTooltip from '@library/SFTooltip.vue'
import { type Formula } from '../formulas'

defineOptions({
  name: 'FormulaValue'
})

const props = defineProps<{
  /**
   * Name of the value, shown below the result of the formula
   */
  label: string
  /**
   * Already formatted value
   */
  value: string
  /**
   * How the value is calculated, shown in the tooltip
   */
  formula: Formula
}>()
</script>
