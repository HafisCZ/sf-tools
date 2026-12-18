<template>
  <div>
    <div class="flex flex-col gap-2.5 px-5 py-3.5">
      <SettingsRow :label="localize('game_value')">
        <SFSelect ref="value-ref" v-model="gameValue" size="sm" :aria-label="localize('game_value')" :options="valueOptions" :page-size="50" search />
      </SettingsRow>
      <SettingsRow :label="localize('value')">
        <BlockExpressionField v-model="value" :label="localize('value')" :scope="{ ...cellScope, value: false, change: false }" :editor="props.editor" />
      </SettingsRow>
      <SettingsRow :label="localize('name')">
        <ValueOrExpression v-model="name" :label="localize('name')" :accepts="['text', 'number']" :scope="NO_SCOPE" :editor="props.editor">
          <SFInput v-model="nameText" size="sm" :aria-label="localize('name')" />
        </ValueOrExpression>
      </SettingsRow>
      <SettingsRow :label="localize('width')" :changed="column.width !== null" @reset="width = null">
        <SFNumber v-model="width" size="sm" :min="1" suffix="px" :placeholder="String(getDefaultWidth(column.value, column.name.value))" :aria-label="localize('width')" />
      </SettingsRow>
      <SettingsRow :label="localize('sort_by')">
        <BlockExpressionField v-model="sort" :label="localize('sort_by')" :scope="cellScope" :placeholder="localize('its_value')" :editor="props.editor" />
      </SettingsRow>
    </div>
    <SettingsGroup id="column-condition" :title="localize('condition')" always-open :editor="props.editor">
      <BlockExpressionField v-model="condition" :label="localize('condition')" :accepts="['boolean']" :scope="NO_SCOPE" :placeholder="localize('always')" :editor="props.editor" />
    </SettingsGroup>
    <SettingsGroup id="column-repeat" :title="localize('repeat')" always-open :editor="props.editor">
      <SFSelect v-model="repeatMode" size="sm" :options="repeatOptions" :aria-label="localize('repeat')" />
      <template v-if="column.repeat.mode === 'each'">
        <SettingsRow :label="localize('items')">
          <BlockExpressionField v-model="repeatItems" :label="localize('items')" :accepts="['array']" :scope="ROW_SCOPE" :editor="props.editor" />
        </SettingsRow>
        <SettingsRow :label="localize('heading')">
          <BlockExpressionField v-model="repeatHeading" :label="localize('heading')" :accepts="['text', 'number']" :scope="{ ...NO_SCOPE, repeat: true }" :placeholder="localize('blocks.item.words.item')" :editor="props.editor" />
        </SettingsRow>
      </template>
      <SettingsRow v-else-if="column.repeat.mode === 'split'" :label="localize('cells')">
        <SFNumber v-model="repeatCount" size="sm" :aria-label="localize('cells')" :min="1" :max="50" :step="1" />
      </SettingsRow>
    </SettingsGroup>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, useTemplateRef, type ComponentPublicInstance } from 'vue'
import SFInput from '@library/SFInput.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { TABLE_EXPRESSION_CONFIG, type HeaderMapping } from '~/script/expression-config'
import { createBlock, createBlockExpression, getBlocks, getHeaderName, isRowIndex } from '~/xun/configuration/block-expression'
import { fitsType, getNodeType, isBlock } from '~/xun/configuration/blocks'
import { createColumn, getDefaultWidth } from '~/xun/configuration/defaults'
import { hasHeader } from '~/xun/configuration/definitions/data'
import type { BlockExpression, BlockExpressionScope, TableColumn, TableRepeatMode, TableSettings } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { CELL_SCOPE, NO_SCOPE, ROW_SCOPE } from '~/xun/editor/expression/workspace'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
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

const valueSelect = useTemplateRef<ComponentPublicInstance>('value-ref')

const GAME_VALUES = Array.from(TABLE_EXPRESSION_CONFIG.entries())
  .filter(([, entry]) => entry.type === 'header' && !entry.isInternal && !entry.isDeprecated && !(entry.data as HeaderMapping).disabled)
  .map(([name]) => name)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

const CUSTOM_VALUE = ':custom'
const INDEX_VALUE = ':index'

const value = useModelField(column, 'value')
const name = useModelField(column, 'name')
const nameText = useModelField(name, 'value')
const width = useModelField(column, 'width')
const sort = useModelField(column, 'sort')
const condition = useModelField(column, 'condition')
const repeat = useModelField(column, 'repeat')
const repeatItems = useModelField(repeat, 'items')
const repeatHeading = useModelField(repeat, 'heading')

const valueOptions = computed((): SelectOption[] => [{ value: CUSTOM_VALUE, label: localize('custom') }, { value: INDEX_VALUE, label: localize('index') }, ...GAME_VALUES.filter((entry) => hasHeader(props.editor.type.value, entry)).map((entry) => ({ value: entry, label: entry }))])

const gameValue = computed({
  get: () => {
    const current = getHeaderName(column.value.value) ?? ''

    return GAME_VALUES.includes(current) ? current : isRowIndex(column.value.value) ? INDEX_VALUE : CUSTOM_VALUE
  },
  set: (picked: string) => {
    if (picked !== CUSTOM_VALUE) {
      column.value = createColumn(column.value.id, picked === INDEX_VALUE ? '#' : picked, createBlockExpression(picked === INDEX_VALUE ? createBlock('row_index') : createBlock('header', { header: picked })))
    } else if (gameValue.value !== CUSTOM_VALUE) {
      value.value = createBlockExpression()
    }
  }
})

const cellScope = computed((): BlockExpressionScope => ({
  ...CELL_SCOPE,
  repeat: column.value.repeat.mode !== 'off',
  change: column.value.change.shown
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

onMounted(() => {
  if (props.pickValue) {
    const element = valueSelect.value?.$el as HTMLElement | undefined

    element?.querySelector('button')?.click()
  }
})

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
