<template>
  <template v-if="props.column.hasDifference && !props.cell.empty">
    <td class="pl-[7px] text-right" :style="style">{{ props.cell.text }}</td>
    <td class="border-white pr-[7px] pl-1 text-left" :class="{ 'border-r': props.column.last }" :style="style">
      <span>{{ props.cell.difference }}</span>
    </td>
  </template>
  <td v-else :colspan="props.column.hasDifference ? 2 : 1" class="border-white px-[7px]" :class="{ 'border-r': props.column.last, 'text-white/55': props.cell.empty }" :style="style">{{ props.cell.text }}</td>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { type HellevatorColumn, type TableCell } from './guild-activity'

defineOptions({
  name: 'HellevatorCell'
})

const props = defineProps<{
  /**
   * Value to show
   */
  cell: TableCell
  /**
   * Column the value is in
   */
  column: HellevatorColumn
}>()

const style = computed(() => ({ background: props.cell.background, color: props.cell.color }))
</script>
