<template>
  <div>
    <SFTabs v-model="tab" class="border-b border-line px-3 py-2" :options="tabs" />
    <div v-if="tab === 'general'" class="flex flex-col gap-2.5 px-5 py-3.5">
      <SettingsRow :label="localize.global('stats.player.name')">
        <SFInput v-model="name" size="sm" :aria-label="localize.global('stats.player.name')" required />
      </SettingsRow>
      <SettingsRow :label="localize.global('dialog.script_edit.description')">
        <SFTextarea v-model="description" :aria-label="localize.global('dialog.script_edit.description')" rows="4" />
      </SettingsRow>
    </div>
    <template v-else-if="tab === 'rows'">
      <div class="flex flex-col gap-2.5 px-5 py-3.5 not-first:border-t not-first:border-line">
        <div class="flex items-center justify-between gap-2">
          <SFHeading level="6">{{ localize('sort') }}</SFHeading>
          <SFButton variant="ghost" size="sm" class="-my-1.5 gap-1.5!" @click="addLevel">
            <SFIcon name="plus" />
            {{ localize('add_level') }}
          </SFButton>
        </div>
        <SortLevels v-model="sortLevels" class="pl-3" :class="{ hidden: settings.rows.sort.length === 0 }" :sections="props.sections" :editor="props.editor" />
      </div>
      <div class="flex flex-col gap-2.5 px-5 py-3.5 not-first:border-t not-first:border-line">
        <div class="flex items-center justify-between gap-2">
          <SFHeading level="6">{{ localize('filter') }}</SFHeading>
        </div>
        <div class="flex flex-col gap-2.5 pl-3">
          <SettingsRow :label="localize('show_row_if')">
            <BlockExpressionField v-model="entityFilter" :label="localize('show_row_if')" :accepts="['boolean']" :scope="ROW_SCOPE" :placeholder="localize('always')" :editor="props.editor" />
          </SettingsRow>
          <SettingsRow :label="localize('limit')">
            <SFNumber v-model="limit" size="sm" :aria-label="localize('limit')" :min="1" :step="1" :placeholder="localize('kind_all')" />
          </SettingsRow>
          <SettingsRow :label="localize('no_compare_if')">
            <BlockExpressionField v-model="entityReferenceFilter" :label="localize('no_compare_if')" :accepts="['boolean']" :scope="ROW_SCOPE" :placeholder="localize('never')" :editor="props.editor" />
          </SettingsRow>
        </div>
      </div>
    </template>
    <div v-else-if="tab === 'variables'" class="flex flex-col not-first:border-t not-first:border-line">
      <VariableList v-model="variables" :values="props.values" :editor="props.editor" />
    </div>
    <template v-else-if="tab === 'look'">
      <div class="flex flex-col gap-2.5 px-5 py-3.5">
        <SettingsRow :label="localize('column_widths')">
          <SFSelect v-model="widthPolicy" size="sm" :options="widthOptions" :aria-label="localize('column_widths')" />
        </SettingsRow>
        <SFCheckbox v-model="stickyHeadings" :label="localize('sticky_headers')" />
      </div>
      <SettingsGroup id="page" :title="localize('page')" :editor="props.editor">
        <BackgroundRow v-model="pageBackground" :parents="[]" :scope="TABLE_SCOPE" :editor="props.editor" />
        <PaddingRow v-model="pagePadding" :parents="[ZERO_SIDES]" />
        <div class="border-t border-line" />
        <SettingsRow :label="localize('columns')">
          <NumberInput v-model="pageColumns" icon="grip-lines-vertical" :min="1" :label="localize('columns')" suffix="" />
        </SettingsRow>
        <SettingsRow :label="localize('new_row_height')">
          <NumberInput v-model="pageNewRowHeight" icon="arrows-up-down" :min="1" :label="localize('new_row_height')" />
        </SettingsRow>
        <SettingsRow :label="localize.global('grid_editor.gap')">
          <div class="flex gap-2">
            <NumberInput v-model="pageColumnGap" class="w-28" icon="arrows-left-right" :label="localize.global('grid_editor.gap_columns')" />
            <NumberInput v-model="pageRowGap" class="w-28" icon="arrows-up-down" :label="localize.global('grid_editor.gap_rows')" />
          </div>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup id="appearance" :title="localize('appearance')" :editor="props.editor">
        <TextSettings v-model="table" :parents="[]" :scope="CELL_SCOPE" :editor="props.editor" base include-alignment>
          <BackgroundRow v-model="background" :parents="[]" :scope="CELL_SCOPE" :editor="props.editor" base />
        </TextSettings>
        <div class="border-t border-line" />
        <BorderSettings v-model="borders" :edges="['left', 'right', 'top', 'bottom', 'rows', 'columns']" />
        <SettingsRow :label="localize('row_height')">
          <ValueOrExpression v-model="rowHeight" :label="localize('row_height')" :accepts="['number']" :scope="CELL_SCOPE" :editor="props.editor">
            <SFNumber v-model="rowHeightValue" size="sm" :min="1" :placeholder="localize.global('editor.auto')" :aria-label="localize('row_height')" />
          </ValueOrExpression>
        </SettingsRow>
      </SettingsGroup>
    </template>
    <RowSettings v-else :key="rowKind" v-model="rowLayer" :kind="rowKind" :base="settings.table" :editor="props.editor" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import SFTabs from '@library/SFTabs.vue'
import SFTextarea from '@library/SFTextarea.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createBlockExpression } from '~/xun/configuration/block-expression'
import { setPageColumnCount } from '~/xun/configuration/page-grid'
import type { TableLayer, TablePage, TableRowKind, TableSection, TableSettings, TableVariable, TableWidthPolicy } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { CELL_SCOPE, ROW_SCOPE, TABLE_SCOPE } from '~/xun/editor/expression/workspace'
import NumberInput from '~/xun/editor/inputs/NumberInput.vue'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import BorderSettings from '~/xun/editor/settings/BorderSettings.vue'
import PaddingRow from '~/xun/editor/settings/PaddingRow.vue'
import RowSettings from '~/xun/editor/settings/RowSettings.vue'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import SortLevels from '~/xun/editor/settings/SortLevels.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import VariableList from '~/xun/editor/settings/VariableList.vue'
import { ZERO_SIDES } from '~/xun/editor/styles'
import type { TableTab } from '~/xun/editor/types'

defineOptions({
  name: 'TableSettings'
})

const props = defineProps<{
  /**
   * Values of the whole table variables, by variable id
   */
  values: Record<string, unknown>
  /**
   * Sections of the table with their columns, for the sort levels
   */
  sections: TableSection[]
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const settings = defineModel<TableSettings>({ required: true })
const page = defineModel<TablePage>('page', { required: true })
const name = defineModel<string>('name', { required: true })
const description = defineModel<string>('description', { required: true })
const variables = defineModel<TableVariable[]>('variables', { required: true })

const localize = useLocalize('tables')

const rows = useModelField(settings, 'rows')
const sortLevels = useModelField(rows, 'sort')
const entityFilter = useModelField(rows, 'entityFilter')
const limit = useModelField(rows, 'limit')
const entityReferenceFilter = useModelField(rows, 'entityReferenceFilter')
const table = useModelField(settings, 'table')
const background = useModelField(table, 'background')
const borders = useModelField(table, 'borders')
const rowHeight = useModelField(table, 'rowHeight')
const rowHeightValue = useModelField(rowHeight, 'value')
const widthPolicy = useModelField(settings, 'widthPolicy')
const stickyHeadings = useModelField(settings, 'stickyHeadings')
const pageBackground = useModelField(page, 'background')
const pagePadding = useModelField(page, 'padding')
const pageColumnGap = useNumberField('columnGap')
const pageRowGap = useNumberField('rowGap')
const pageNewRowHeight = useNumberField('newRowHeight')

const pageColumns = computed({
  get: () => page.value.columns.length,
  set: (value: number | null) => {
    page.value = setPageColumnCount(page.value, Math.max(1, value ?? 1))
  }
})

function useNumberField(key: 'columnGap' | 'rowGap' | 'newRowHeight') {
  return computed({
    get: () => page.value[key],
    set: (value: number | null) => {
      page.value = {
        ...page.value,
        [key]: value ?? 0
      }
    }
  })
}

const tab = computed({
  get: () => props.editor.tableTab.value,
  set: (value: TableTab) => props.editor.setTableTab(value)
})

const tabs = computed((): SelectOption<TableTab>[] => [
  { value: 'general', label: localize('general') },
  { value: 'rows', label: localize('rows') },
  { value: 'variables', label: localize('variables') },
  { value: 'look', label: localize('look') },
  { value: 'sections', label: localize('sections') },
  { value: 'headings', label: localize('headings') },
  { value: 'cells', label: localize('cells') }
])

const rowKind = computed((): TableRowKind => (tab.value === 'headings' || tab.value === 'sections' ? tab.value : 'cells'))

const rowLayer = computed({
  get: () => settings.value[rowKind.value],
  set: (layer: TableLayer) => {
    settings.value = {
      ...settings.value,
      [rowKind.value]: layer
    }
  }
})

const widthOptions = computed((): SelectOption<TableWidthPolicy>[] => [
  { value: 'grow', label: localize('widths_grow'), image: 'arrows-left-right' },
  { value: 'fixed', label: localize('widths_fixed'), image: 'arrows-left-right-to-line' }
])

function addLevel() {
  sortLevels.value = [
    ...sortLevels.value,
    {
      id: Math.max(0, ...sortLevels.value.map((level) => level.id)) + 1,
      target: 'column',
      targetId: null,
      expression: createBlockExpression(),
      descending: true
    }
  ]
}
</script>
