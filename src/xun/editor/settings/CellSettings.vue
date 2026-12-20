<template>
  <GridEditor v-model="layout" v-model:selected="selected" class="border-t border-line" :preview="preview" :create="createSlotContent" />
  <template v-if="slot">
    <div class="flex flex-col gap-2.5 border-t border-line px-5 py-3.5">
      <SlotSettings v-model="content" :value-label="localize('column_value')" :value-expression="column.value" :scope="scope" :editor="props.editor" />
      <SettingsRow v-if="slot.content.kind === 'value'" :label="localize('format')">
        <FormatSelect v-model="format" :column-id="column.id" :scope="scope" :editor="props.editor" />
      </SettingsRow>
    </div>
    <SettingsGroup id="part-appearance" :title="localize('appearance')" :summary="localize(isAppearanceChanged ? 'changed' : 'table_default')" :editor="props.editor">
      <SlotSizeRow v-model="layout" :slot-id="slot.id" />
      <SettingsRow :label="localize('wrap')">
        <SFSelect v-model="wrap" size="sm" :options="wrapOptions" :aria-label="localize('wrap')" />
      </SettingsRow>
      <div class="border-t border-line" />
      <TextSettings :key="slot.id" v-model="style" :parents="[props.settings.cells, props.settings.table]" :scope="scope" :editor="props.editor" include-alignment>
        <BackgroundRow v-model="background" :parents="[props.settings.cells.background, props.settings.table.background]" :scope="scope" :editor="props.editor" />
      </TextSettings>
      <BorderSettings v-model="borders" :edges="edges" />
    </SettingsGroup>
    <template v-if="slot.content.kind === 'value'">
      <SettingsGroup id="column-change" v-model:enabled="changeShown" :title="localize('change')" :summary="column.change.shown ? localize(`position_${column.change.position}`) : undefined" :editor="props.editor">
        <SettingsRow :label="localize('position')">
          <SFSelect v-model="changePosition" size="sm" :options="positionOptions" :aria-label="localize('position')" />
        </SettingsRow>
        <div class="flex justify-between gap-2">
          <SFCheckbox v-model="changeBrackets" :label="localize('change_brackets')" />
          <SFCheckbox v-model="changeShowZero" :label="localize('change_zero')" />
          <SFCheckbox v-model="changeInverted" :label="localize('change_inverted')" />
        </div>
        <SettingsRow :label="localize('format')">
          <FormatSelect v-model="changeFormat" :column-id="column.id" :scope="scope" :editor="props.editor" change />
        </SettingsRow>
        <TextSettings v-model="changeStyle" :parents="[]" :scope="scope" :editor="props.editor">
          <BackgroundRow v-model="changeBackground" :parents="[]" :scope="scope" :editor="props.editor" />
        </TextSettings>
      </SettingsGroup>
      <SettingsGroup id="column-empty" :title="localize('empty_value')" :summary="column.empty.text || localize('nothing')" :editor="props.editor">
        <SettingsRow :label="localize('text')">
          <SFInput v-model="emptyText" size="sm" :aria-label="localize('text')" />
        </SettingsRow>
        <SettingsRow :label="localize('background')" :changed="column.empty.background !== null" @reset="emptyBackground = null">
          <SFColor v-model="emptyBackground" size="sm" :fallback="localize('default')" :aria-label="localize('background')" />
        </SettingsRow>
      </SettingsGroup>
    </template>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFColor from '@library/SFColor.vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createSlotContent, getHeaderMapping } from '~/xun/configuration/defaults'
import type { BlockExpressionScope, TableChangePosition, TableColumn, TableEdge, TablePartItem, TableSettings, TableWrap } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor'
import { CELL_SCOPE } from '~/xun/editor/expression/workspace'
import FormatSelect from '~/xun/editor/inputs/FormatSelect.vue'
import GridEditor from '~/xun/editor/inputs/GridEditor.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import BorderSettings from '~/xun/editor/settings/BorderSettings.vue'
import { useSelectedGridSlot } from '~/xun/editor/settings/grid'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import SlotSettings from '~/xun/editor/settings/SlotSettings.vue'
import SlotSizeRow from '~/xun/editor/settings/SlotSizeRow.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import { isChanged, isTextStyleChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'CellSettings'
})

const props = defineProps<{
  /**
   * Settings of the table, the cells fall back to them
   */
  settings: TableSettings
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const column = defineModel<TableColumn>({ required: true })

const localize = useLocalize('tables')

const cells = useModelField(column, 'cells')
const layout = useModelField(cells, 'layout')
const background = useModelField(cells, 'background')
const format = useModelField(column, 'format')
const borders = useModelField(column, 'borders')
const wrap = useModelField(column, 'wrap')
const change = useModelField(column, 'change')
const changeShown = useModelField(change, 'shown')
const changePosition = useModelField(change, 'position')
const changeBrackets = useModelField(change, 'brackets')
const changeShowZero = useModelField(change, 'showZero')
const changeFormat = useModelField(change, 'format')
const changeBackground = useModelField(change, 'background')
const changeStyle = useModelField(change, 'style')
const empty = useModelField(column, 'empty')
const emptyText = useModelField(empty, 'text')
const emptyBackground = useModelField(empty, 'background')

const { selected, slot, content, style } = useSelectedGridSlot(layout)

const part = computed((): TablePartItem => ({
  type: 'column',
  id: column.value.id
}))

const preview = computed(() => props.editor.previewPart(part.value))

const scope = computed((): BlockExpressionScope => ({
  ...CELL_SCOPE,
  repeat: column.value.repeat.mode !== 'off',
  change: column.value.change.shown
}))

const positionOptions = computed((): SelectOption<TableChangePosition>[] => [
  { value: 'inline', label: localize('position_inline') },
  { value: 'below', label: localize('position_below') }
])

const wrapOptions = computed((): SelectOption<TableWrap>[] => [
  { value: 'grow', label: localize('wrap_grow') },
  { value: 'wrap', label: localize('wrap_wrap') },
  { value: 'cut', label: localize('wrap_cut') }
])

const changeInverted = computed({
  get: () => column.value.change.inverted ?? getHeaderMapping(column.value.value)?.flip ?? false,
  set: (value: boolean) => {
    change.value = {
      ...change.value,
      inverted: value
    }
  }
})

const isAppearanceChanged = computed(() => !!slot.value && (isTextStyleChanged(slot.value.content.style) || isChanged(column.value.cells.background) || Object.values(column.value.borders).some((line) => line !== null)))

const edges = computed((): TableEdge[] => (column.value.repeat.mode === 'off' ? ['left', 'right', 'top', 'bottom', 'rows'] : ['left', 'right', 'top', 'bottom', 'rows', 'columns']))
</script>
