<template>
  <div class="relative min-w-0" :class="setting.dynamic ? 'basis-full' : 'flex-1 [&_button[aria-haspopup=dialog]]:pr-8 [&_button[aria-haspopup=menu]]:pr-9 [&_input]:pr-8'">
    <BlockExpressionField v-if="setting.dynamic" v-model="expression" toggle-space :label="props.label" :accepts="props.accepts" :scope="props.scope" :editor="props.editor" />
    <slot v-else />
    <SFButton
      variant="ghost"
      class="absolute! top-1.25 right-1.25 size-6! min-h-0! shrink-0 rounded! border-0! p-0!"
      :class="setting.dynamic ? 'bg-accent/10! text-accent!' : 'text-faint!'"
      :aria-pressed="setting.dynamic"
      :aria-label="localize('expression', { name: props.label })"
      :title="localize('expression', { name: props.label })"
      @click="dynamic = !dynamic"
    >
      <span class="font-serif text-[13px] leading-4 font-bold italic">fx</span>
    </SFButton>
  </div>
</template>

<script setup lang="ts" generic="TValue">
import SFButton from '@library/SFButton.vue'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import type { BlockExpressionScope, BlockValueType, TableStyleValue } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'

defineOptions({
  name: 'ValueOrExpression'
})

const props = defineProps<{
  /**
   * Name of the setting, for its expression
   */
  label: string
  /**
   * Types its expression can give
   */
  accepts: BlockValueType[]
  /**
   * What its expression can use
   */
  scope: BlockExpressionScope
  /**
   * The editor the field is in
   */
  editor: TableEditorState
}>()

const setting = defineModel<TableStyleValue<TValue>>({ required: true })

defineSlots<{
  /**
   * Control for the fixed value, shown while no expression is used
   */
  default(): unknown
}>()

const localize = useLocalize('tables')

const expression = useModelField(setting, 'expression')
const dynamic = useModelField(setting, 'dynamic')
</script>
