<template>
  <div class="relative flex min-w-0 flex-1">
    <SFButton v-bind="$attrs" variant="ghost" block class="min-h-8.5! min-w-0 justify-start! overflow-hidden bg-page! px-3! py-1.5! font-normal!" :class="[active ? 'border-accent!' : 'border-line!', endPadding]" :aria-pressed="active" :aria-label="props.label" @click="toggle">
      <span v-if="expression.root" class="line-clamp-3 min-w-0 text-left font-mono text-[13px] leading-5 whitespace-normal wrap-anywhere text-white">
        <ScriptText :node="expression.root" :parameters="props.scope.parameters" :editor="props.editor" />
      </span>
      <span v-else class="text-faint">{{ props.placeholder }}</span>
    </SFButton>
    <SFButton
      v-if="expression.root"
      variant="ghost"
      class="absolute! top-1.25 size-6! min-h-0! shrink-0 rounded! border-0! p-0! text-[10px]! text-faint! hover:text-white!"
      :class="props.toggleSpace ? 'right-8' : 'right-1.25'"
      :aria-label="localize('clear', { name: props.label })"
      :title="localize('clear', { name: props.label })"
      @click="clear"
    >
      <SFIcon name="xmark" />
    </SFButton>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import { createBlockExpression } from '~/xun/configuration/block-expression'
import type { BlockExpression, BlockExpressionScope, BlockValueType } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor'
import ScriptText from '~/xun/editor/expression/ScriptText.vue'

defineOptions({
  name: 'BlockExpressionField',
  inheritAttrs: false
})

const props = defineProps<{
  /**
   * Name of the setting, shown in the editor
   */
  label: string
  /**
   * Text shown while the field is empty
   */
  placeholder?: string
  /**
   * Types the field can use, anything when not set
   */
  accepts?: BlockValueType[]
  /**
   * What of the cell the field can use
   */
  scope: BlockExpressionScope
  /**
   * Title of the editor instead of the part and the label
   */
  title?: string
  /**
   * Keeps room at the right end for the fx toggle laid over the field
   */
  toggleSpace?: boolean
  /**
   * The editor the field is in
   */
  editor: TableEditorState
}>()

const expression = defineModel<BlockExpression>({ required: true })

const localize = useLocalize('tables')

const endPadding = computed(() => {
  if (expression.value.root && props.toggleSpace) {
    return 'pr-16!'
  }

  return expression.value.root || props.toggleSpace ? 'pr-9!' : ''
})

const key = Symbol('BlockExpressionField')

const workspace = props.editor.workspace

const active = computed(() => workspace.target.value?.key === key)

onBeforeUnmount(() => workspace.close(key))

function toggle() {
  if (active.value) {
    workspace.close(key)
    return
  }

  workspace.open({
    key,
    get title() {
      return props.title ?? [props.editor.partName.value, props.label].filter(Boolean).join(' - ')
    },
    label: props.label,
    accepts: props.accepts ?? ['any'],
    get scope() {
      return props.scope
    },
    read: () => expression.value,
    write: (value) => {
      expression.value = value
    }
  })
}

function clear() {
  expression.value = createBlockExpression()
}
</script>
