<template>
  <span
    class="inline-flex shrink-0 text-[13px] leading-4.5"
    :class="[props.shape === 'condition' ? 'rounded-[14px]' : props.shape === 'array' ? 'rounded-xs' : 'rounded', { 'w-full': props.wide && !isBlock(props.node), 'ring-2 ring-blue-500/60': fits, 'bg-blue-500/30 ring-blue-500!': isDropSlot }]"
    :data-expression-slot="props.readonly ? undefined : props.address.index"
    :data-expression-parent="props.readonly ? undefined : (props.address.parent ?? '')"
  >
    <BlockPiece v-if="isBlock(props.node)" :block="props.node" :workspace="props.workspace" :nested="!props.root && !props.wide" :readonly="props.readonly" :parameters="props.parameters" />
    <span v-else-if="props.readonly" :class="[SHAPE_CLASSES[props.shape], props.wide ? WIDE_CLASSES[props.shape] : `justify-center ${props.root ? ROOT_CLASSES[props.shape] : INLINE_CLASSES[props.shape]}`]" class="inline-flex items-center gap-1.5 bg-page px-2 text-white ring-1 ring-line ring-inset">
      <span v-if="color" class="size-3 rounded-xs border border-white/35" :style="{ background: color }" />
      {{ text }}
    </span>
    <span
      v-else
      class="inline-flex items-center gap-1 bg-page ring-1 ring-line ring-inset hover:bg-[color-mix(in_srgb,var(--color-white)_10%,var(--color-page))]"
      :class="[SHAPE_CLASSES[props.shape], props.wide ? WIDE_CLASSES[props.shape] : props.root && !props.node ? 'h-7 min-w-34' : INLINE_CLASSES[props.shape], { 'pl-2': color }]"
    >
      <SFColor v-if="color" v-model="color" compact class="size-3! min-h-0! rounded-xs! border-0! [&>span]:size-3! [&>span]:rounded-xs!" :aria-label="text" @pointerdown.stop />
      <SFButton variant="ghost" class="h-full min-h-0! flex-1 rounded-[inherit]! border-0! bg-transparent! px-2! py-0! leading-4.5! font-normal! text-white!" :class="{ 'justify-start!': props.wide, 'pl-1!': color }" :aria-label="text || localize('empty_slot')" aria-haspopup="menu" @click="openPicker">{{
        text
      }}</SFButton>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFColor from '@library/SFColor.vue'
import { useLocalize } from '@utils/localization'
import { isBlock } from '~/xun/configuration/blocks'
import { createLiteral, type SlotAddress } from '~/xun/configuration/block-expression'
import type { BlockMenuOption, TableNode } from '~/xun/configuration/types'
import BlockPiece from '~/xun/editor/expression/BlockPiece.vue'
import { getLiteralLabel } from '~/xun/editor/expression/forms'
import type { BlockExpressionWorkspace } from '~/xun/editor/expression/workspace'

defineOptions({
  name: 'BlockSlot'
})

const props = defineProps<{
  /**
   * What is in the slot
   */
  node: TableNode
  /**
   * Where the slot is in the expression
   */
  address: SlotAddress
  /**
   * Workspace the slot is in
   */
  workspace: BlockExpressionWorkspace
  /**
   * Outline of the empty slot, the same as of the pieces that fit in
   */
  shape: 'value' | 'condition' | 'array'
  /**
   * Names the numbers in this slot stand for, like classes
   */
  valueNames?: BlockMenuOption[] | null
  /**
   * A slot on its own instead of inside a block, like the value of the whole field or a value in the block picker
   */
  root?: boolean
  /**
   * Takes the whole width it gets, on a line of its own
   */
  wide?: boolean
  /**
   * Only shows what is in the slot
   */
  readonly?: boolean
  /**
   * Parameter names of the edited function
   */
  parameters?: string[] | null
}>()

const SHAPE_CLASSES = {
  value: 'rounded',
  condition: 'rounded-full',
  array: 'rounded-xs border-x-3 border-line-strong'
}

const INLINE_CLASSES = {
  value: 'h-5.5 min-w-8',
  condition: 'h-5.5 min-w-12',
  array: 'h-5.5 min-w-9'
}

const ROOT_CLASSES = {
  value: 'h-7 min-w-8',
  condition: 'h-7 min-w-12',
  array: 'h-7 min-w-9'
}

const WIDE_CLASSES = {
  value: 'h-7 w-full min-w-[var(--slot-width,56px)]',
  condition: 'h-7 w-full min-w-[var(--slot-condition-width,96px)]',
  array: 'h-7 w-full min-w-[var(--slot-width,56px)]'
}

const localize = useLocalize('tables')

const fits = computed(() => !props.readonly && props.workspace.canDrop(props.address))

const isDropSlot = computed(() => !props.readonly && props.workspace.dropAddress.value?.parent === props.address.parent && props.workspace.dropAddress.value.index === props.address.index)

const color = computed({
  get: () => (!isBlock(props.node) && props.node?.kind === 'color' ? String(props.node.value) : null),
  set: (value: string | null) => {
    if (value) {
      props.workspace.fillSlot(props.address, createLiteral('color', value))
    }
  }
})

const text = computed(() => (isBlock(props.node) || props.node === null ? '' : getLiteralLabel(props.node, props.valueNames)))

function openPicker(event: MouseEvent) {
  props.workspace.openPicker({
    mode: 'fill',
    address: props.address,
    valueNames: props.valueNames ?? null,
    anchor: (event.currentTarget as HTMLElement).getBoundingClientRect()
  })
}
</script>
