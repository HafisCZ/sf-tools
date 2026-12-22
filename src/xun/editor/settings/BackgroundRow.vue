<template>
  <SettingsRow :label="localize('background')" :changed="!props.base && isChanged(background)" @reset="background = createDynamicValue<string | null>(null)">
    <ValueOrExpression v-model="background" :label="localize('background')" :accepts="['color']" :scope="props.scope" :editor="props.editor">
      <SFColor v-model="color" size="sm" :fallback="fallback" :aria-label="localize('background')" />
    </ValueOrExpression>
  </SettingsRow>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFColor from '@library/SFColor.vue'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createDynamicValue } from '~/xun/configuration/defaults'
import type { BlockExpressionScope, TableDynamicValue } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import { EXPRESSION, getInherited, isChanged } from '~/xun/editor/styles'

defineOptions({
  name: 'BackgroundRow'
})

const props = defineProps<{
  /**
   * Backgrounds used where nothing is set here, from the closest one to the table
   */
  parents: TableDynamicValue<string | null>[]
  /**
   * The table's base style, which has nothing to go back to
   */
  base?: boolean
  /**
   * What the background expression can use
   */
  scope: BlockExpressionScope
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const background = defineModel<TableDynamicValue<string | null>>({ required: true })

const localize = useLocalize('tables')

const color = useModelField(background, 'value')

const fallback = computed(() => {
  const value = getInherited(props.parents)

  return value === EXPRESSION ? 'fx' : typeof value === 'string' ? value : localize.global('general.default')
})
</script>
