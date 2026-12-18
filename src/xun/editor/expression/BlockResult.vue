<template>
  <span v-if="text !== undefined" class="inline-flex items-center gap-1.5 text-[13px] whitespace-nowrap text-muted tabular-nums">
    =
    <span v-if="color" class="size-3.25 rounded-xs border border-white/35" :style="{ background: color }" />
    <span class="max-w-80 truncate">{{ text }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getCSSBackground } from '@utils/colors'
import { getNodeType } from '~/xun/configuration/blocks'
import { isComplete } from '~/xun/configuration/block-expression'
import type { TableNode } from '~/xun/configuration/types'
import { describeValue } from '~/xun/editor/expression/forms'
import type { BlockExpressionWorkspace } from '~/xun/editor/expression/workspace'

defineOptions({
  name: 'BlockResult'
})

const props = defineProps<{
  /**
   * Piece whose result is shown, nothing shows while it has empty slots
   */
  node: TableNode
  /**
   * Workspace whose expression holds the piece
   */
  workspace: BlockExpressionWorkspace
}>()

const value = computed(() => (isComplete(props.node, props.workspace.variables.value) ? props.workspace.evaluate(props.node) : undefined))

const text = computed(() => describeValue(value.value))

const color = computed(() => (getNodeType(props.node, props.workspace.variables.value) === 'color' ? getCSSBackground(value.value) : ''))
</script>
