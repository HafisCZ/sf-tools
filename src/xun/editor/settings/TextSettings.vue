<template>
  <SettingsRow :label="localize('text_color')" :changed="!props.base && isChanged(style.foreground)" @reset="update({ foreground: createDynamicValue<string | null>(null) })">
    <ValueOrExpression v-model="foreground" :label="localize('text_color')" :accepts="['color']" :scope="props.scope" :editor="props.editor">
      <SFColor v-model="foregroundColor" size="sm" :fallback="foregroundFallback" :aria-label="localize('text_color')" />
    </ValueOrExpression>
  </SettingsRow>
  <slot />
  <div class="border-t border-line" />
  <SettingsRow :label="localize('font')" :changed="!props.base && (style.fontSize !== null || style.font !== null)" @reset="resetFont">
    <div class="grid auto-cols-fr grid-flow-col gap-2">
      <NumberInput v-model="fontSize" icon="font" :min="1" :label="localize('font_size')" :placeholder="getFallback(props.parents.map((parent) => parent.fontSize))" />
      <SFSelect v-model="fontChoice" class="min-w-0" size="sm" :options="fontOptions" :aria-label="localize('typeface')" />
    </div>
  </SettingsRow>
  <SettingsRow v-if="fontChoice === CUSTOM_FONT" :label="localize('font_name')">
    <SFInput v-model="fontName" size="sm" placeholder="Arial" :aria-label="localize('font_name')" />
  </SettingsRow>
  <SettingsRow :label="localize('weight')" :changed="!props.base && style.weight !== null" @reset="update({ weight: null })">
    <SFSelect v-model="weight" size="sm" :options="weightOptions" :aria-label="localize('weight')" />
  </SettingsRow>
  <SettingsRow :label="localize('slant')" :changed="!props.base && style.slant !== null" @reset="update({ slant: null })">
    <SFSelect v-model="slant" size="sm" :options="slantOptions" :aria-label="localize('slant')" />
  </SettingsRow>
  <div class="border-t border-line" />
  <SettingsRow v-if="props.includeAlignment" :label="localize('align')" :changed="!props.base && (style.alignment.horizontal !== null || style.alignment.vertical !== null)" @reset="update({ alignment: { horizontal: null, vertical: null } })">
    <AlignSelect v-model="alignment" :label="localize('align')" :inherited="inheritedAlignment" :base="props.base" />
  </SettingsRow>
  <PaddingRow v-model="padding" :parents="props.parents.map((parent) => parent.padding)" :base="props.base" />
</template>

<script setup lang="ts" generic="TStyle extends TableTextStyle">
import { computed, ref } from 'vue'
import SFColor from '@library/SFColor.vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createDynamicValue } from '~/xun/configuration/defaults'
import type { BlockExpressionScope, TableAlignment, TableSlant, TableTextStyle, TableWeight } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import AlignSelect from '~/xun/editor/inputs/AlignSelect.vue'
import NumberInput from '~/xun/editor/inputs/NumberInput.vue'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import PaddingRow from '~/xun/editor/settings/PaddingRow.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import { EXPRESSION, getFirstSet, getInherited, isChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'TextSettings'
})

const props = defineProps<{
  /**
   * Styles used where nothing is set here, from the closest one to the table
   */
  parents: TableTextStyle[]
  /**
   * The table's base style, which has nothing to go back to
   */
  base?: boolean
  /**
   * Shows the alignment, which a change next to its value doesn't have
   */
  includeAlignment?: boolean
  /**
   * What the text color expression can use
   */
  scope: BlockExpressionScope
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const style = defineModel<TStyle>({ required: true })

defineSlots<{
  /**
   * Settings shown under the text color, like the background
   */
  default?(): unknown
}>()

const localize = useLocalize('tables')

const INHERIT = ':inherit'

const foreground = useModelField(style, 'foreground')
const foregroundColor = useModelField(foreground, 'value')
const fontSize = useModelField(style, 'fontSize')
const alignment = useModelField(style, 'alignment')
const padding = useModelField(style, 'padding')

const foregroundFallback = computed(() => {
  const value = getInherited(props.parents.map((parent) => parent.foreground))

  return value === EXPRESSION ? 'fx' : (value ?? localize.global('editor.auto'))
})

const unsetOption = computed((): SelectOption<typeof INHERIT> => ({ value: INHERIT, label: props.base ? localize.global('general.default') : localize('inherit') }))

const weightOptions = computed((): SelectOption<TableWeight | typeof INHERIT>[] => [unsetOption.value, { value: 'regular', label: localize('regular') }, { value: 'bold', label: localize('bold') }])

const weight = computed({
  get: () => style.value.weight ?? INHERIT,
  set: (value: TableWeight | typeof INHERIT) => update({ weight: value === INHERIT ? null : value })
})

const CUSTOM_FONT = ':custom'

const fontOptions = computed((): SelectOption[] => [...(props.base ? [] : [unsetOption.value]), { value: 'Roboto', label: 'Roboto' }, { value: 'Lato', label: 'Lato' }, { value: 'monospace', label: localize('monospace') }, { value: CUSTOM_FONT, label: localize('custom') }])

const customFontPicked = ref(false)

const PRESET_FONTS = ['Roboto', 'Lato', 'monospace']

const fontChoice = computed({
  get: () => {
    const font = style.value.font

    if (customFontPicked.value || (font === null ? props.base : !PRESET_FONTS.includes(font))) {
      return CUSTOM_FONT
    }

    return font ?? INHERIT
  },
  set: (value: string) => {
    customFontPicked.value = value === CUSTOM_FONT

    if (value !== CUSTOM_FONT) {
      update({ font: value === INHERIT ? null : value })
    }
  }
})

const fontName = computed({
  get: () => style.value.font ?? '',
  set: (value: string) => update({ font: value.trim() ? value : null })
})

const slantOptions = computed((): SelectOption<TableSlant | typeof INHERIT>[] => [unsetOption.value, { value: 'upright', label: localize('normal') }, { value: 'italic', label: localize('italic') }])

const slant = computed({
  get: () => style.value.slant ?? INHERIT,
  set: (value: TableSlant | typeof INHERIT) => update({ slant: value === INHERIT ? null : value })
})

const inheritedAlignment = computed((): TableAlignment => ({
  horizontal: getFirstSet(props.parents.map((parent) => parent.alignment.horizontal)),
  vertical: getFirstSet(props.parents.map((parent) => parent.alignment.vertical))
}))

function getFallback(values: (number | null)[]) {
  return String(getFirstSet(values) ?? localize.global('editor.auto'))
}

function resetFont() {
  customFontPicked.value = false

  update({ font: null, fontSize: null })
}

function update(change: Partial<TableTextStyle>) {
  style.value = {
    ...style.value,
    ...change
  }
}
</script>
