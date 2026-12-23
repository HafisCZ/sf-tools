<template>
  <div>
    <div class="flex flex-col gap-2.5 px-5 py-3.5">
      <SettingsRow :label="localize.global('stats.player.name')">
        <ValueOrExpression v-model="name" :label="localize.global('stats.player.name')" :accepts="['text', 'number']" :scope="TABLE_SCOPE" :editor="props.editor">
          <SFInput v-model="nameValue" size="sm" :aria-label="localize.global('stats.player.name')" />
        </ValueOrExpression>
      </SettingsRow>
      <SettingsRow :label="localize('name_column')">
        <SFSelect v-model="nameColumnId" size="sm" :options="columnOptions" :aria-label="localize('name_column')" />
      </SettingsRow>
      <SettingsRow :label="localize('every_column')">
        <SFSelect v-model="calculation" size="sm" :options="calculationOptions" :aria-label="localize('every_column')" />
      </SettingsRow>
      <SettingsRow :label="localize('place')">
        <SFSelect v-model="place" size="sm" :options="placeOptions" :aria-label="localize('place')" />
      </SettingsRow>
    </div>
    <SettingsGroup id="summary-appearance" :title="localize('appearance')" :summary="localize(isAppearanceChanged ? 'changed' : 'table_default')" :editor="props.editor">
      <TextSettings v-model="layer" :parents="[props.settings.cells, props.settings.table]" :scope="NO_SCOPE" :editor="props.editor" include-alignment>
        <BackgroundRow v-model="background" :parents="[props.settings.cells.background, props.settings.table.background]" :scope="NO_SCOPE" :editor="props.editor" />
      </TextSettings>
      <div class="border-t border-line" />
      <BorderSettings v-model="borders" :edges="['top', 'bottom', 'columns']" />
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
import type { TableColumn, TableSettings, TableSummary, TableSummaryCalculation, TableSummaryPlace } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { NO_SCOPE, TABLE_SCOPE } from '~/xun/editor/expression/workspace'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import BorderSettings from '~/xun/editor/settings/BorderSettings.vue'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import { isChanged, isTextStyleChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'SummarySettings'
})

const props = defineProps<{
  /**
   * Columns of the table, the name of the row goes into one of them
   */
  columns: TableColumn[]
  /**
   * Settings of the table, the row falls back to them
   */
  settings: TableSettings
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const summary = defineModel<TableSummary>({ required: true })

const localize = useLocalize('tables')

const name = useModelField(summary, 'name')
const nameValue = useModelField(name, 'value')
const calculation = useModelField(summary, 'calculation')
const place = useModelField(summary, 'place')
const layer = useModelField(summary, 'layer')
const background = useModelField(layer, 'background')
const borders = useModelField(layer, 'borders')

const NOWHERE = 'none'

const nameColumnId = computed({
  get: () => summary.value.nameColumnId ?? NOWHERE,
  set: (value: number | typeof NOWHERE) => {
    summary.value = {
      ...summary.value,
      nameColumnId: value === NOWHERE ? null : value
    }
  }
})

const columnOptions = computed((): SelectOption<number | typeof NOWHERE>[] => [
  {
    value: NOWHERE,
    label: localize('nowhere')
  },
  ...props.columns.map((column) => ({
    value: column.id,
    label: column.name.value || localize('column')
  }))
])

const CALCULATIONS: TableSummaryCalculation[] = ['nothing', 'sum', 'average', 'lowest', 'highest', 'median', 'count']

const calculationOptions = computed((): SelectOption<TableSummaryCalculation>[] =>
  CALCULATIONS.map((value) => ({
    value,
    label: value === 'nothing' ? localize('nothing') : localize(`calculations.${value}`)
  }))
)

const placeOptions = computed((): SelectOption<TableSummaryPlace>[] => [
  {
    value: 'below',
    label: localize('place_below')
  },
  {
    value: 'above',
    label: localize('place_above')
  }
])

const isAppearanceChanged = computed(() => isTextStyleChanged(summary.value.layer) || isChanged(summary.value.layer.background) || Object.values(summary.value.layer.borders).some((line) => line !== null))
</script>
