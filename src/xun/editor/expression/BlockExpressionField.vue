<template>
  <div ref="field-ref" class="relative min-w-0 flex-1" :class="props.fixed ? '[&_button[aria-haspopup=dialog]]:pr-8 [&_button[aria-haspopup=menu]]:pr-9 [&_input]:pr-8' : 'flex'">
    <slot v-if="props.fixed" name="fixed" :open="openPicker" />
    <SFButton
      v-else
      v-bind="$attrs"
      variant="ghost"
      block
      class="min-h-8.5! min-w-0 justify-start! overflow-hidden bg-page! py-1.5! pr-16! pl-3! text-sm! font-normal!"
      :class="active || picker ? 'border-accent!' : 'border-line!'"
      :aria-pressed="active"
      :aria-label="props.label"
      @pointerdown="wasOpen = picker !== null"
      @click="openField"
    >
      <span v-if="simple" class="min-w-0 truncate" :style="{ color: getCategoryColor(simple.category) }">{{ simple.label }}</span>
      <span v-else-if="expression.root" class="line-clamp-3 min-w-0 text-left font-mono text-[13px] leading-5 whitespace-normal wrap-anywhere text-white">
        <ScriptText :node="expression.root" :parameters="props.scope.parameters" :editor="props.editor" />
      </span>
      <span v-else class="text-faint">{{ props.placeholder }}</span>
    </SFButton>
    <SFButton v-if="expression.root && !props.fixed" variant="ghost" class="absolute! top-1.25 right-8 size-6! min-h-0! shrink-0 rounded! border-0! p-0! text-[10px]! text-faint! hover:text-white!" :aria-label="localize('clear', { name: props.label })" :title="localize('clear', { name: props.label })" @click="clear">
      <SFIcon name="xmark" />
    </SFButton>
    <SFButton
      variant="ghost"
      class="absolute! top-1.25 right-1.25 size-6! min-h-0! shrink-0 rounded! border-0! p-0! text-xs!"
      :class="picker || active ? 'bg-accent/10! text-accent!' : 'text-faint!'"
      :aria-label="localize(props.formulaOnly ? 'expression' : 'pick_value', { name: props.label })"
      :title="localize(props.formulaOnly ? 'expression' : 'pick_value', { name: props.label })"
      @pointerdown="wasOpen = picker !== null"
      @click="pressButton"
    >
      <span v-if="props.formulaOnly" class="font-serif text-[13px] leading-4 font-bold italic">fx</span>
      <SFIcon v-else name="database" />
    </SFButton>
    <ValuePicker v-if="picker" :anchor="picker" :accepts="props.accepts ?? ['any']" :scope="props.scope" :current="props.fixed ? null : expression.root" :options="props.options" :editor="props.editor" @select="pick" @option="pickOption" @formula="openFormula" @close="picker = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { createBlockExpression } from '~/xun/configuration/block-expression'
import { getCategoryColor } from '~/xun/configuration/definitions/categories'
import type { BlockExpression, BlockExpressionScope, BlockValueType, TableBlock } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { getSimpleValue } from '~/xun/editor/expression/expression-text'
import ScriptText from '~/xun/editor/expression/ScriptText.vue'
import ValuePicker from '~/xun/editor/inputs/ValuePicker.vue'
import type { ValuePickerOption } from '~/xun/editor/types'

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
   * Shows the fixed slot in place of the expression, the button stays at its right end
   */
  fixed?: boolean
  /**
   * Choices listed before the values
   */
  options?: ValuePickerOption[]
  /**
   * The button opens the block editor right away, with no list of values
   */
  formulaOnly?: boolean
  /**
   * The editor the field is in
   */
  editor: TableEditorState
}>()

const expression = defineModel<BlockExpression>({ required: true })

const emit = defineEmits<{
  /**
   * A value was picked from the list, the expression is already set to it
   */
  pick: [block: TableBlock]
  /**
   * One of the choices before the values was picked
   */
  option: [value: string]
}>()

defineSlots<{
  /**
   * Control shown in place of the expression while the field is fixed, open shows the list of values
   */
  fixed(props: { open: () => void }): unknown
}>()

const localize = useLocalize('tables')

const fieldElement = useTemplateRef('field-ref')

const picker = shallowRef<Rectangle | null>(null)
const wasOpen = ref(false)

const simple = computed(() => getSimpleValue(expression.value.root, props.editor.variables.value))

const key = Symbol('BlockExpressionField')

const workspace = props.editor.workspace

const active = computed(() => workspace.target.value?.key === key)

onBeforeUnmount(() => workspace.close(key))

function openPicker() {
  picker.value = fieldElement.value?.getBoundingClientRect() ?? null
}

function openEditor() {
  if (props.fixed && expression.value.root !== null) {
    expression.value = {
      ...expression.value
    }
  }

  workspace.open({
    key,
    get title() {
      return props.title ?? [props.editor.selectionName.value, props.label].filter(Boolean).join(' - ')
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

function toggleEditor() {
  if (active.value) {
    workspace.close(key)
  } else {
    openEditor()
  }
}

function openField() {
  if (props.formulaOnly || (expression.value.root !== null && !simple.value)) {
    toggleEditor()
  } else if (!wasOpen.value) {
    openPicker()
  }
}

function pressButton() {
  if (props.formulaOnly) {
    toggleEditor()
  } else if (!wasOpen.value) {
    openPicker()
  }
}

function pick(block: TableBlock) {
  picker.value = null
  workspace.close(key)

  expression.value = createBlockExpression(block)

  emit('pick', block)
}

function pickOption(value: string) {
  picker.value = null
  workspace.close(key)

  emit('option', value)
}

function openFormula() {
  picker.value = null

  openEditor()
}

function clear() {
  expression.value = createBlockExpression()
}

defineExpose({
  openPicker
})
</script>
