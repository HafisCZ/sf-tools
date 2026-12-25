<template>
  <div class="flex flex-col gap-2.5 px-5 py-3.5">
    <BackgroundRow v-model="background" :parents="[props.settings.cells.background, props.settings.table.background]" :scope="partScope" :editor="props.editor" />
    <WrapRow v-model="wrap" />
  </div>
  <GridEditor v-model="layout" v-model:selected="selected" class="border-t border-line" :preview="preview" :create="createSlotContent" />
  <template v-if="slot">
    <div class="flex flex-col gap-2.5 border-t border-line px-5 py-3.5">
      <SlotSettings v-model="content" :value-label="ownValue && localize('column_value')" :value-expression="ownValue" :scope="partScope" :editor="props.editor">
        <SettingsRow v-if="valueShown" :label="localize('format')">
          <FormatSelect v-model="format" :column-id="column.id" :scope="slotScope" :editor="props.editor" />
        </SettingsRow>
      </SlotSettings>
    </div>
    <SettingsGroup id="part-appearance" :title="localize('appearance')" :summary="localize(isAppearanceChanged ? 'changed' : 'table_default')" :editor="props.editor">
      <SlotSizeRow v-model="layout" :slot-id="slot.id" />
      <div class="border-t border-line" />
      <TextSettings :key="slot.id" v-model="style" :parents="[props.settings.cells, props.settings.table]" :scope="slotScope" :editor="props.editor" include-alignment />
    </SettingsGroup>
    <SettingsGroup v-if="valueShown" id="slot-change" v-model:enabled="changeShown" :title="localize('change')" :summary="changeShown ? localize(`position_${changePosition}`) : undefined" :editor="props.editor">
      <SettingsRow :label="localize.global('general.position')">
        <SFSelect v-model="changePosition" size="sm" :options="positionOptions" :aria-label="localize.global('general.position')" />
      </SettingsRow>
      <div class="flex justify-between gap-2">
        <SFCheckbox v-model="changeBrackets" :label="localize('change_brackets')" />
        <SFCheckbox v-model="changeShowZero" :label="localize('change_zero')" />
        <SFCheckbox v-model="changeInverted" :label="localize('change_inverted')" />
      </div>
      <SettingsRow :label="localize('format')">
        <FormatSelect v-model="changeFormat" :column-id="column.id" :scope="slotScope" :editor="props.editor" change />
      </SettingsRow>
      <TextSettings :key="slot.id" v-model="changeStyle" :parents="[]" :scope="slotScope" :editor="props.editor">
        <BackgroundRow v-model="changeBackground" :parents="[]" :scope="slotScope" :editor="props.editor" />
      </TextSettings>
    </SettingsGroup>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createSlotContent, getHeaderMapping, showsValue } from '~/xun/configuration/defaults'
import type { BlockExpressionScope, TableCellPart, TableChangePosition, TableColumn, TableSettings } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { CELL_SCOPE, ROW_SCOPE } from '~/xun/editor/expression/workspace'
import FormatSelect from '~/xun/editor/inputs/FormatSelect.vue'
import GridEditor from '~/xun/editor/inputs/GridEditor.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import { useSelectedGridSlot } from '~/xun/editor/settings/selected-grid-slot'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import SlotSettings from '~/xun/editor/settings/SlotSettings.vue'
import SlotSizeRow from '~/xun/editor/settings/SlotSizeRow.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import WrapRow from '~/xun/editor/settings/WrapRow.vue'
import { isTextStyleChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'CellPartSettings'
})

const props = defineProps<{
  /**
   * Cells of the column the settings are for
   */
  part: TableCellPart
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

const cells = useModelField(column, props.part)
const layout = useModelField(cells, 'layout')
const background = useModelField(cells, 'background')
const wrap = useModelField(cells, 'wrap')

const { selected, slot, content, style } = useSelectedGridSlot(layout)

const format = useModelField(content, 'format')
const change = useModelField(content, 'change')
const changeShown = useModelField(change, 'shown')
const changePosition = useModelField(change, 'position')
const changeBrackets = useModelField(change, 'brackets')
const changeShowZero = useModelField(change, 'showZero')
const changeFormat = useModelField(change, 'format')
const changeBackground = useModelField(change, 'background')
const changeStyle = useModelField(change, 'style')

const preview = computed(() =>
  props.editor.previewPart({
    type: props.part,
    id: column.value.id
  })
)

const ownValue = computed(() => (props.part === 'cells' ? column.value.value : undefined))

const valueShown = computed(() => !!slot.value && showsValue(slot.value.content))

const partScope = computed((): BlockExpressionScope => ({
  ...(props.part === 'cells' ? CELL_SCOPE : ROW_SCOPE),
  repeat: column.value.repeat.mode !== 'off'
}))

const slotScope = computed((): BlockExpressionScope => {
  if (!slot.value || !valueShown.value) return partScope.value

  return {
    ...partScope.value,
    value: true,
    change: changeShown.value,
    slot: {
      part: props.part,
      id: slot.value.id
    }
  }
})

const positionOptions = computed((): SelectOption<TableChangePosition>[] => [
  { value: 'inline', label: localize('position_inline') },
  { value: 'below', label: localize.global('dialog.profile_create.below') }
])

const changeInverted = computed({
  get: () => change.value.inverted ?? getHeaderMapping(content.value.kind === 'text' ? content.value.text.expression : column.value.value)?.flip ?? false,
  set: (value: boolean) => {
    change.value = {
      ...change.value,
      inverted: value
    }
  }
})

const isAppearanceChanged = computed(() => !!slot.value && isTextStyleChanged(slot.value.content.style))
</script>
