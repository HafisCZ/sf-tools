<template>
  <div class="flex flex-col gap-2.5 px-5 py-3.5">
    <BackgroundRow v-model="background" :parents="[props.settings.headings.background, props.settings.table.background]" :scope="scope" :editor="props.editor" />
    <WrapRow v-model="wrap" />
  </div>
  <GridEditor v-model="layout" v-model:selected="selected" class="border-t border-line" :preview="preview" :create="createSlotContent" />
  <template v-if="slot">
    <div class="flex flex-col gap-2.5 border-t border-line px-5 py-3.5">
      <SlotSettings v-model="content" :value-label="localize.global('stats.player.name')" :scope="scope" :editor="props.editor" />
    </div>
    <SettingsGroup id="part-appearance" :title="localize('appearance')" :summary="localize(isAppearanceChanged ? 'changed' : 'table_default')" :editor="props.editor">
      <SlotSizeRow v-model="layout" :slot-id="slot.id" />
      <div class="border-t border-line" />
      <TextSettings :key="slot.id" v-model="style" :parents="[props.settings.headings, props.settings.table]" :scope="scope" :editor="props.editor" include-alignment />
    </SettingsGroup>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createSlotContent } from '~/xun/configuration/defaults'
import type { BlockExpressionScope, TableColumn, TablePartItem, TableSettings } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { NO_SCOPE } from '~/xun/editor/expression/workspace'
import GridEditor from '~/xun/editor/inputs/GridEditor.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import { useSelectedGridSlot } from '~/xun/editor/settings/selected-grid-slot'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SlotSettings from '~/xun/editor/settings/SlotSettings.vue'
import SlotSizeRow from '~/xun/editor/settings/SlotSizeRow.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import WrapRow from '~/xun/editor/settings/WrapRow.vue'
import { isTextStyleChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'HeadingSettings'
})

const props = defineProps<{
  /**
   * Settings of the table, the heading falls back to them
   */
  settings: TableSettings
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const column = defineModel<TableColumn>({ required: true })

const localize = useLocalize('tables')

const heading = useModelField(column, 'heading')
const layout = useModelField(heading, 'layout')
const background = useModelField(heading, 'background')
const wrap = useModelField(heading, 'wrap')

const { selected, slot, content, style } = useSelectedGridSlot(layout)

const part = computed((): TablePartItem => ({
  type: 'heading',
  id: column.value.id
}))

const preview = computed(() => props.editor.previewPart(part.value))

const scope = computed((): BlockExpressionScope => ({
  ...NO_SCOPE,
  repeat: column.value.repeat.mode !== 'off'
}))

const isAppearanceChanged = computed(() => !!slot.value && isTextStyleChanged(slot.value.content.style))
</script>
