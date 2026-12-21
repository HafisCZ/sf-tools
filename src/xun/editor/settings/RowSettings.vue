<template>
  <SettingsGroup id="appearance" :title="localize('appearance')" :editor="props.editor">
    <TextSettings v-model="layer" :parents="[props.base]" :scope="scope" :editor="props.editor" include-alignment>
      <BackgroundRow v-model="background" :parents="[props.base.background]" :scope="scope" :editor="props.editor" />
    </TextSettings>
    <div class="border-t border-line" />
    <BorderSettings v-model="borders" :edges="props.row === 'cells' ? ['rows', 'columns'] : ['columns', 'bottom']" />
    <SettingsRow :label="localize('row_height')" :changed="isChanged(layer.rowHeight)" @reset="rowHeight = createStyleValue<number | null>(null)">
      <ValueOrExpression v-model="rowHeight" :label="localize('row_height')" :accepts="['number']" :scope="scope" :editor="props.editor">
        <SFNumber v-model="rowHeightValue" size="sm" :min="1" :placeholder="rowHeightFallback" :aria-label="localize('row_height')" />
      </ValueOrExpression>
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFNumber from '@library/SFNumber.vue'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createStyleValue } from '~/xun/configuration/defaults'
import type { TableLayer } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor'
import { CELL_SCOPE, NO_SCOPE } from '~/xun/editor/expression/workspace'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import BorderSettings from '~/xun/editor/settings/BorderSettings.vue'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import { isChanged } from '~/xun/editor/styles'
import type { TableRowKind } from '~/xun/editor/types'

defineOptions({
  name: 'RowSettings'
})

const props = defineProps<{
  /**
   * Kind of row whose defaults are edited
   */
  row: TableRowKind
  /**
   * The base style of the whole table, the row falls back to it
   */
  base: TableLayer
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const layer = defineModel<TableLayer>({ required: true })

const localize = useLocalize('tables')

const background = useModelField(layer, 'background')
const borders = useModelField(layer, 'borders')
const rowHeight = useModelField(layer, 'rowHeight')
const rowHeightValue = useModelField(rowHeight, 'value')

const scope = computed(() => (props.row === 'cells' ? CELL_SCOPE : NO_SCOPE))

const rowHeightFallback = computed(() => {
  const table = props.base.rowHeight

  return table.dynamic ? 'fx' : String(table.value ?? localize('auto'))
})
</script>
