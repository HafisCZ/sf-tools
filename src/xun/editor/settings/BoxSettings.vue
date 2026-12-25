<template>
  <div>
    <div class="flex flex-col gap-2.5 px-5 py-3.5">
      <SlotSettings v-model="slotContent" :scope="TABLE_SCOPE" :editor="props.editor">
        <SettingsRow v-if="showsValue(box)" :label="localize('format')">
          <FormatSelect v-model="format" :scope="TABLE_SCOPE" :editor="props.editor" />
        </SettingsRow>
      </SlotSettings>
    </div>
    <SettingsGroup id="box-appearance" :title="localize('appearance')" :summary="localize(isAppearanceChanged ? 'changed' : 'table_default')" :editor="props.editor">
      <TextSettings v-model="style" :parents="[defaults, props.base]" :scope="TABLE_SCOPE" :editor="props.editor" include-alignment>
        <BackgroundRow v-model="background" :parents="[]" :scope="TABLE_SCOPE" :editor="props.editor" />
      </TextSettings>
    </SettingsGroup>
    <SettingsGroup id="box-borders" :title="localize('borders')" :summary="areBordersChanged ? localize('changed') : localize.global('general.none')" :editor="props.editor">
      <BorderSettings v-model="borders" :edges="['top', 'right', 'bottom', 'left']" />
    </SettingsGroup>
    <SettingsGroup id="box-condition" :title="localize('show_if')" :summary="describeExpression(box.condition, props.editor.variables.value, localize('always'), localize('formula'))" :editor="props.editor">
      <SettingsRow :label="localize('condition')">
        <BlockExpressionField v-model="condition" :label="localize('condition')" :accepts="['boolean']" :scope="TABLE_SCOPE" :placeholder="localize('always')" :editor="props.editor" />
      </SettingsRow>
    </SettingsGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createTextStyle, showsValue } from '~/xun/configuration/defaults'
import type { TableBox, TableLayer, TableSlotContent, TableTextStyle } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { describeExpression } from '~/xun/editor/expression/expression-text'
import { TABLE_SCOPE } from '~/xun/editor/expression/workspace'
import FormatSelect from '~/xun/editor/inputs/FormatSelect.vue'
import BackgroundRow from '~/xun/editor/settings/BackgroundRow.vue'
import BorderSettings from '~/xun/editor/settings/BorderSettings.vue'
import SettingsGroup from '~/xun/editor/settings/SettingsGroup.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import SlotSettings from '~/xun/editor/settings/SlotSettings.vue'
import TextSettings from '~/xun/editor/settings/TextSettings.vue'
import { isChanged, isTextStyleChanged, ZERO_SIDES } from '~/xun/editor/styles'

defineOptions({
  name: 'BoxSettings'
})

const props = defineProps<{
  /**
   * The table's base style, the text of the box falls back to it
   */
  base: TableLayer
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const box = defineModel<TableBox>({ required: true })

const localize = useLocalize('tables')

const slotContent = computed({
  get: (): TableSlotContent => box.value,
  set: (value: TableSlotContent) => {
    box.value = {
      ...box.value,
      ...value
    }
  }
})

const format = useModelField(box, 'format')
const style = useModelField(box, 'style')
const background = useModelField(box, 'background')
const borders = useModelField(box, 'borders')
const condition = useModelField(box, 'condition')

const defaults = computed((): TableTextStyle => ({
  ...createTextStyle(),
  alignment: {
    horizontal: 'left',
    vertical: 'middle'
  },
  padding: ZERO_SIDES
}))

const isAppearanceChanged = computed(() => isTextStyleChanged(box.value.style) || isChanged(box.value.background))

const areBordersChanged = computed(() => Object.values(box.value.borders).some((line) => line !== null))
</script>
