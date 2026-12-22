<template>
  <BlockExpressionField v-model="expression" :fixed="!setting.dynamic" :formula-only="props.formulaOnly" :label="props.label" :accepts="props.accepts" :scope="props.scope" :editor="props.editor">
    <template #fixed>
      <slot />
    </template>
  </BlockExpressionField>
</template>

<script setup lang="ts" generic="TValue">
import { computed } from 'vue'
import type { BlockExpression, BlockExpressionScope, BlockValueType, TableDynamicValue } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'

defineOptions({
  name: 'ValueOrExpression'
})

const props = defineProps<{
  /**
   * Name of the setting, for its expression
   */
  label: string
  /**
   * Types its expression can give
   */
  accepts: BlockValueType[]
  /**
   * What its expression can use
   */
  scope: BlockExpressionScope
  /**
   * The button opens the block editor right away, with no list of values
   */
  formulaOnly?: boolean
  /**
   * The editor the field is in
   */
  editor: TableEditorState
}>()

const setting = defineModel<TableDynamicValue<TValue>>({ required: true })

defineSlots<{
  /**
   * Control for the fixed value, shown while no expression is used
   */
  default(): unknown
}>()

const expression = computed({
  get: () => setting.value.expression,
  set: (value: BlockExpression) => {
    setting.value = {
      ...setting.value,
      expression: value,
      dynamic: value.root !== null
    }
  }
})
</script>
