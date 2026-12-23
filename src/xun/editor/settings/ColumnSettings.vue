<template>
  <div>
    <div class="flex flex-col gap-2.5 px-5 py-3.5">
      <SettingsRow :label="localize('shows')">
        <BlockExpressionField ref="value-ref" v-model="value" :label="localize('shows')" :scope="{ ...cellScope, value: false }" :editor="props.editor" @pick="replaceValue" />
      </SettingsRow>
      <SettingsRow :label="localize.global('stats.player.name')">
        <ValueOrExpression v-model="name" :label="localize.global('stats.player.name')" :accepts="['text', 'number']" :scope="NO_SCOPE" :editor="props.editor">
          <SFInput v-model="nameText" size="sm" :aria-label="localize.global('stats.player.name')" />
        </ValueOrExpression>
      </SettingsRow>
      <SettingsRow :label="localize('width')" :changed="column.width !== null" @reset="width = null">
        <SFNumber v-model="width" size="sm" :min="1" suffix="px" :placeholder="String(getDefaultWidth(column.value, column.name.value))" :aria-label="localize('width')" />
      </SettingsRow>
    </div>
    <SettingsGroup id="column-sort" :title="localize('sorting')" :summary="describeExpression(column.sort, props.editor.variables.value, localize('by_its_value'), localize('formula'))" :editor="props.editor">
      <SettingsRow :label="localize('sort_by')">
        <BlockExpressionField v-model="sort" :label="localize('sort_by')" :scope="cellScope" :placeholder="localize('its_value')" :editor="props.editor" />
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup id="column-condition" :title="localize('show_if')" :summary="describeExpression(column.condition, props.editor.variables.value, localize('always'), localize('formula'))" :editor="props.editor">
      <SettingsRow :label="localize('condition')">
        <BlockExpressionField v-model="condition" :label="localize('condition')" :accepts="['boolean']" :scope="NO_SCOPE" :placeholder="localize('always')" :editor="props.editor" />
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup id="column-repeat" :title="localize('repeat')" :summary="localize(`repeat_${column.repeat.mode}`)" :editor="props.editor">
      <SFSelect v-model="repeatMode" size="sm" :options="repeatOptions" :aria-label="localize('repeat')" />
      <template v-if="column.repeat.mode === 'each'">
        <SettingsRow :label="localize('items')">
          <BlockExpressionField v-model="repeatItems" :label="localize('items')" :accepts="['array']" :scope="ROW_SCOPE" :editor="props.editor" />
        </SettingsRow>
        <SettingsRow :label="localize('heading')">
          <BlockExpressionField v-model="repeatHeading" :label="localize('heading')" :accepts="['text', 'number']" :scope="{ ...NO_SCOPE, repeat: true }" placeholder="repeat item" :editor="props.editor" />
        </SettingsRow>
      </template>
      <SettingsRow v-else-if="column.repeat.mode === 'split'" :label="localize('cells')">
        <SFNumber v-model="repeatCount" size="sm" :aria-label="localize('cells')" :min="1" :max="50" :step="1" />
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup id="borders" :title="localize('borders')" :summary="localize(areBordersChanged ? 'changed' : 'table_default')" :editor="props.editor">
      <BorderSettings v-model="borders" :edges="edges" />
    </SettingsGroup>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import SFInput from '@library/SFInput.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createBlock, createBlockExpression, getBlocks } from '~/xun/configuration/block-expression'
import { fitsType, getNodeType, isBlock } from '~/xun/configuration/blocks'
import { createColumn, getDefaultWidth } from '~/xun/configuration/defaults'
import type { BlockExpression, BlockExpressionScope, TableBlock, TableColumn, TableEdge, TableRepeatMode, TableSettings } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { describeExpression, getSimpleValue } from '~/xun/editor/expression/expression-text'
import { CELL_SCOPE, NO_SCOPE, ROW_SCOPE } from '~/xun/editor/expression/workspace'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import BorderSettings from '~/xun/editor/settings/BorderSettings.vue'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'

defineOptions({
  name: 'ColumnSettings'
})

const props = defineProps<{
  /**
   * Settings of the table, its variables decide what a value gives
   */
  settings: TableSettings
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
  /**
   * Opens the list of game values right away
   */
  pickValue?: boolean
}>()

const column = defineModel<TableColumn>({ required: true })

const localize = useLocalize('tables')

const valueField = useTemplateRef('value-ref')

const value = useModelField(column, 'value')
const name = useModelField(column, 'name')
const nameText = useModelField(name, 'value')
const width = useModelField(column, 'width')
const sort = useModelField(column, 'sort')
const condition = useModelField(column, 'condition')
const repeat = useModelField(column, 'repeat')
const repeatItems = useModelField(repeat, 'items')
const repeatHeading = useModelField(repeat, 'heading')
const borders = useModelField(column, 'borders')

const cellScope = computed((): BlockExpressionScope => ({
  ...CELL_SCOPE,
  repeat: column.value.repeat.mode !== 'off'
}))

const repeatOptions = computed((): SelectOption<TableRepeatMode>[] => [
  { value: 'off', label: localize('repeat_off') },
  { value: 'each', label: localize('repeat_each') },
  { value: 'split', label: localize('repeat_split') }
])

const repeatMode = computed({
  get: () => column.value.repeat.mode,
  set: (mode: TableRepeatMode) => {
    const current = column.value.repeat.mode

    let expression = column.value.value

    if (current === 'each' && mode !== 'each') {
      expression = endRepeat(expression)
    } else if (current === 'split' && mode !== 'split') {
      expression = endSplit(expression)
    }

    if (mode === 'each') {
      expression = startRepeat(expression)
    } else if (mode === 'split') {
      expression = startSplit(expression)
    }

    column.value = {
      ...column.value,
      value: expression,
      repeat: {
        ...column.value.repeat,
        mode
      }
    }
  }
})

const repeatCount = computed({
  get: () => column.value.repeat.count,
  set: (count: number | null) => {
    if (count !== null) {
      repeat.value = {
        ...repeat.value,
        count
      }
    }
  }
})

const areBordersChanged = computed(() => Object.values(column.value.borders).some((line) => line !== null))

const edges = computed((): TableEdge[] => (column.value.repeat.mode === 'off' ? ['left', 'right', 'top', 'bottom', 'rows'] : ['left', 'right', 'top', 'bottom', 'rows', 'columns']))

onMounted(() => {
  if (props.pickValue) {
    valueField.value?.openPicker()
  }
})

function replaceValue(block: TableBlock) {
  const name = getSimpleValue(block, props.editor.variables.value)?.columnName ?? ''

  column.value = createColumn(column.value.id, name, createBlockExpression(block))
}

function startRepeat(expression: BlockExpression): BlockExpression {
  if (getBlocks(expression.root).some((block) => block.type === 'item' || block.type === 'index')) return expression

  return {
    root: createBlock('item'),
    loose: isBlock(expression.root) ? [{ x: 24, y: 110, block: expression.root }, ...expression.loose] : expression.loose
  }
}

function endRepeat(expression: BlockExpression): BlockExpression {
  if (!isBlock(expression.root) || expression.root.type !== 'item') return expression

  return {
    root: expression.loose.at(0)?.block ?? null,
    loose: expression.loose.slice(1)
  }
}

function startSplit(expression: BlockExpression) {
  const root = expression.root

  return root !== null && !fitsType(getNodeType(root, props.editor.variables.value), ['array']) ? createBlockExpression(createBlock('array_of', {}, [root, null])) : expression
}

function endSplit(expression: BlockExpression) {
  const root = expression.root

  return isBlock(root) && root.type === 'array_of' && root.slots.slice(1).every((node) => node === null) ? createBlockExpression(root.slots[0] ?? null) : expression
}
</script>
