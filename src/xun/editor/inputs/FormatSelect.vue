<template>
  <ValueOrExpression v-model="setting" formula-only :label="localize('format')" :accepts="['any']" :scope="props.scope" :editor="props.editor">
    <SFSelect v-model="format" size="sm" :options="options" :aria-label="localize('format')">
      <template #option="{ option }">
        <span class="flex min-w-0 flex-1 justify-between gap-3">
          <span>{{ option.label }}</span>
          <span class="truncate text-muted">{{ getPreview(option.value) }}</span>
        </span>
      </template>
      <template #value="{ option }">
        <span class="truncate">{{ option.label }}</span>
      </template>
    </SFSelect>
  </ValueOrExpression>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import type { BlockExpressionScope, TableDynamicValue, TableFormat } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'

defineOptions({
  name: 'FormatSelect'
})

const props = defineProps<{
  /**
   * Column the previews are made for
   */
  columnId?: number
  /**
   * Formats the change instead of the value
   */
  change?: boolean
  /**
   * What the format expression can use
   */
  scope: BlockExpressionScope
  /**
   * The editor the field is in
   */
  editor: TableEditorState
}>()

const setting = defineModel<TableDynamicValue<TableFormat | null>>({ required: true })

const localize = useLocalize('tables')

const DEFAULT = 'default'

type FormatOption = TableFormat | typeof DEFAULT

const CHOICES: FormatOption[] = [DEFAULT, 'number', 'fnumber', 'nnumber', 'exponential_number', 'boolean', 'date', 'time', 'datetime', 'duration', 'weekday', 'image']

const options = computed((): SelectOption<FormatOption>[] => CHOICES.map((value) => ({ value, label: localize(`formats.${value}`) })))

function toFormat(value: FormatOption) {
  return value === DEFAULT ? null : value
}

const format = computed({
  get: (): FormatOption => setting.value.value ?? DEFAULT,
  set: (value) => {
    setting.value = {
      ...setting.value,
      value: toFormat(value)
    }
  }
})

function getPreview(value: FormatOption) {
  const slot = props.scope.slot
  if (!slot || props.columnId === undefined) return ''

  return props.editor.previewFormat(props.columnId, slot, toFormat(value), props.change)
}
</script>
