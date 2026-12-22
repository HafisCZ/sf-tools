<template>
  <div>
    <div class="flex flex-col gap-2.5 px-5 py-3.5">
      <SettingsRow :label="localize('shows')">
        <SFSelect v-model="shows" size="sm" :options="showsOptions" :aria-label="localize('shows')" />
      </SettingsRow>
      <SettingsRow v-if="cell.shows === 'text'" :label="localize('text')">
        <SFInput v-model="text" size="sm" :aria-label="localize('text')" />
      </SettingsRow>
      <SettingsRow v-else-if="cell.shows === 'formula'" :label="localize('formula')">
        <BlockExpressionField v-model="formula" :label="localize('formula')" :scope="TABLE_SCOPE" :editor="props.editor" />
      </SettingsRow>
      <SettingsRow :label="localize('format')">
        <FormatSelect v-model="format" :column-id="props.column.id" :scope="TABLE_SCOPE" :editor="props.editor" />
      </SettingsRow>
    </div>
    <SettingsGroup id="summary-cell-appearance" :title="localize('appearance')" :summary="localize(isAppearanceChanged ? 'changed' : 'row_default')" :editor="props.editor">
      <TextSettings v-model="style" :parents="[summary.layer, props.settings.cells, props.settings.table]" :scope="NO_SCOPE" :editor="props.editor" include-alignment>
        <BackgroundRow v-model="background" :parents="[summary.layer.background, props.settings.cells.background, props.settings.table.background]" :scope="NO_SCOPE" :editor="props.editor" />
      </TextSettings>
    </SettingsGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createSummaryCell } from '~/xun/configuration/defaults'
import type { TableColumn, TableSettings, TableSummary, TableSummaryCell, TableSummaryShows } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { NO_SCOPE, TABLE_SCOPE } from '~/xun/editor/expression/workspace'
import FormatSelect from '~/xun/editor/inputs/FormatSelect.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import { isChanged, isTextStyleChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'SummaryCellSettings'
})

const props = defineProps<{
  /**
   * Column the cell sits under
   */
  column: TableColumn
  /**
   * Settings of the table, the cell falls back to them
   */
  settings: TableSettings
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const summary = defineModel<TableSummary>({ required: true })

const localize = useLocalize('tables')

const cell = computed({
  get: () => summary.value.cells.find((entry) => entry.columnId === props.column.id) ?? createSummaryCell(props.column.id),
  set: (value: TableSummaryCell) => {
    summary.value = {
      ...summary.value,
      cells: [...summary.value.cells.filter((entry) => entry.columnId !== props.column.id), value]
    }
  }
})

const shows = useModelField(cell, 'shows')
const text = useModelField(cell, 'text')
const formula = useModelField(cell, 'formula')
const format = useModelField(cell, 'format')
const style = useModelField(cell, 'style')
const background = useModelField(cell, 'background')

const rowDefault = computed(() => {
  const calculation = summary.value.calculation

  if (summary.value.nameColumnId === props.column.id) {
    return localize('row_name')
  }

  return calculation === 'nothing' ? localize('nothing') : localize(`calculations.${calculation}`)
})

const showsOptions = computed((): SelectOption<TableSummaryShows>[] => [
  {
    value: 'row',
    label: localize('row_default_value', { value: rowDefault.value })
  },
  {
    type: 'divider'
  },
  {
    value: 'nothing',
    label: localize('nothing')
  },
  {
    value: 'text',
    label: localize('text')
  },
  {
    value: 'name',
    label: localize('row_name')
  },
  {
    type: 'divider'
  },
  ...(['sum', 'average', 'lowest', 'highest', 'median', 'count'] as const).map((value) => ({
    value,
    label: localize(`calculations.${value}`)
  })),
  {
    type: 'divider'
  },
  {
    value: 'formula',
    label: localize('formula')
  }
])

const isAppearanceChanged = computed(() => isTextStyleChanged(cell.value.style) || isChanged(cell.value.background))
</script>
