<template>
  <div>
    <div class="flex flex-col gap-2.5 px-5 py-3.5">
      <SettingsRow :label="localize.global('stats.player.name')">
        <SFInput v-model="name" size="sm" class="min-w-0" :aria-label="localize.global('stats.player.name')" />
      </SettingsRow>
    </div>
    <SettingsGroup id="column-sort" :title="localize('sorting')" :summary="describeExpression(section.sort, props.editor.variables.value, localize('not_sortable'), localize('formula'))" :editor="props.editor">
      <SettingsRow :label="localize('sort_by')">
        <BlockExpressionField v-model="sort" :label="localize('sort_by')" :scope="ROW_SCOPE" :placeholder="localize('not_sortable')" :editor="props.editor" />
      </SettingsRow>
    </SettingsGroup>
    <SettingsGroup id="borders" :title="localize('borders')" :summary="localize(areBordersChanged ? 'changed' : 'table_default')" :editor="props.editor">
      <BorderSettings v-model="borders" :edges="['left', 'right', 'top', 'bottom', 'rows', 'columns']" />
    </SettingsGroup>
    <div class="flex flex-col gap-2.5 border-t border-line px-5 py-3.5">
      <BackgroundRow v-model="background" :parents="[props.settings.sections.background, props.settings.table.background]" :scope="NO_SCOPE" :editor="props.editor" />
      <WrapRow v-model="wrap" />
    </div>
    <GridEditor v-model="layout" v-model:selected="selected" class="border-t border-line" :preview="preview" :create="createSlotContent" />
    <template v-if="slot">
      <div class="flex flex-col gap-2.5 border-t border-line px-5 py-3.5">
        <SlotSettings v-model="content" :value-label="localize.global('stats.player.name')" :scope="NO_SCOPE" :editor="props.editor" />
      </div>
      <SettingsGroup id="part-appearance" :title="localize('appearance')" :summary="localize(isAppearanceChanged ? 'changed' : 'table_default')" :editor="props.editor">
        <SlotSizeRow v-model="layout" :slot-id="slot.id" />
        <div class="border-t border-line" />
        <TextSettings :key="slot.id" v-model="style" :parents="[props.settings.sections, props.settings.table]" :scope="NO_SCOPE" :editor="props.editor" include-alignment />
      </SettingsGroup>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFInput from '@library/SFInput.vue'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createSlotContent } from '~/xun/configuration/defaults'
import type { TablePartItem, TableSection, TableSettings } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { describeExpression } from '~/xun/editor/expression/expression-text'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { NO_SCOPE, ROW_SCOPE } from '~/xun/editor/expression/workspace'
import GridEditor from '~/xun/editor/inputs/GridEditor.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import BorderSettings from '~/xun/editor/settings/BorderSettings.vue'
import { useSelectedGridSlot } from '~/xun/editor/settings/selected-grid-slot'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import SlotSettings from '~/xun/editor/settings/SlotSettings.vue'
import SlotSizeRow from '~/xun/editor/settings/SlotSizeRow.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import WrapRow from '~/xun/editor/settings/WrapRow.vue'
import { isTextStyleChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'SectionSettings'
})

const props = defineProps<{
  /**
   * Settings of the table, the section name falls back to them
   */
  settings: TableSettings
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const section = defineModel<TableSection>({ required: true })

const localize = useLocalize('tables')

const name = useModelField(section, 'name')
const sort = useModelField(section, 'sort')
const borders = useModelField(section, 'borders')
const heading = useModelField(section, 'heading')
const layout = useModelField(heading, 'layout')
const background = useModelField(heading, 'background')
const wrap = useModelField(heading, 'wrap')

const { selected, slot, content, style } = useSelectedGridSlot(layout)

const part = computed((): TablePartItem => ({
  type: 'section',
  id: section.value.id
}))

const preview = computed(() => props.editor.previewPart(part.value))

const areBordersChanged = computed(() => Object.values(section.value.borders).some((line) => line !== null))

const isAppearanceChanged = computed(() => !!slot.value && isTextStyleChanged(slot.value.content.style))
</script>
