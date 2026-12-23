<template>
  <span
    v-if="form"
    :data-block-form="props.block.id"
    class="inline-grid shrink-0 items-start justify-items-start gap-y-1.5 border px-2 align-top text-[13px] leading-4.5 font-normal whitespace-nowrap text-white select-none"
    :class="[
      type === 'boolean' ? (props.compact ? 'rounded-full' : 'rounded-xl') : type === 'array' ? 'rounded-xs border-x-3' : 'rounded-md',
      form.canRemoveGroups ? 'grid-cols-[auto_auto_auto_auto_auto_minmax(0,1fr)_auto]' : 'grid-cols-[auto_auto_auto_auto_auto_minmax(0,1fr)]',
      { 'gap-x-2 pb-2': !props.compact, 'cursor-grab': !props.readonly, 'opacity-35': dragged, 'ring-2 ring-blue-500': selected }
    ]"
    :style="style"
    @pointerdown="startDrag"
    @contextmenu="openContextMenu"
  >
    <span class="col-span-full -mx-2 flex items-center justify-between gap-4 justify-self-stretch pr-1 pl-2.5 font-bold" :class="[titleShape, props.compact ? 'min-h-6.5 pr-2.5' : 'min-h-7 border-b']" :style="titleStyle">
      <SFButton v-if="form.titleMenu && !props.readonly" variant="ghost" class="min-h-0! rounded-xs! border-0! p-0! leading-4.5! text-white!" aria-haspopup="menu" @click="openOptionMenu($event, form.titleMenu)">{{ form.title }}</SFButton>
      <span v-else :class="{ 'text-white': form.titleMenu, 'text-xs leading-4.5': form.titleMenu && !props.compact }">{{ form.title }}</span>
      <SFButton
        v-if="form.addLabel && !props.compact"
        variant="ghost"
        class="size-5! min-h-0! rounded! border-0! p-0! text-[10px]! text-white! hover:brightness-125"
        :class="{ 'pointer-events-none': props.readonly }"
        :style="{ background: tint(32) }"
        :aria-label="form.addLabel"
        :title="form.addLabel"
        @click="props.workspace.addBlockGroup(props.block.id)"
      >
        <SFIcon name="plus" />
      </SFButton>
    </span>
    <template v-for="line in lines" :key="line.gridRow">
      <span v-if="line.startsRow && line.group !== undefined && groupMove?.group === line.group" class="col-span-full -mx-1.5 self-stretch justify-self-stretch rounded-md shadow-xl" :style="{ ...getLineStyle(line), gridRow: `${line.gridRow} / span ${getGroupHeight(line.group)}`, background: tint(34) }" />
      <span
        v-if="line.startsRow && canMoveGroups && line.group !== undefined"
        class="col-start-1 -mx-1 flex h-7 cursor-grab touch-none items-center px-1 text-[11px]"
        :class="{ 'pointer-events-none': props.readonly }"
        :style="{ ...getLineStyle(line), color: tint(65) }"
        :data-group="line.group"
        :title="localize('move_line')"
        @pointerdown="groupDrag.start($event, line.group)"
      >
        <SFIcon name="grip-vertical" />
      </span>
      <template v-for="(field, fieldIndex) in line.fields" :key="fieldIndex">
        <span class="flex h-7 items-center" :class="fieldIndex > 0 ? 'col-start-4' : canMoveGroups && line.group !== undefined ? 'col-start-2' : 'col-span-2 col-start-1'" :style="{ ...getLineStyle(line), ...labelStyle }" :data-group="line.group">{{ field.label }}</span>
        <span class="flex justify-self-stretch" :class="getFieldClass(line, fieldIndex)" :style="getLineStyle(line)" :data-group="line.group">
          <BlockSlot v-if="field.index !== undefined" v-bind="getSlotProps(field.index)" :workspace="props.workspace" wide />
          <template v-else-if="field.menu">
            <span v-if="props.readonly" class="flex h-7 items-center text-xs font-bold">{{ getLabel(field.menu) }}</span>
            <SFButton v-else variant="ghost" class="min-h-7! justify-start! rounded! border-0! p-0! leading-4.5! text-white!" aria-haspopup="menu" @click="openOptionMenu($event, field.menu)">{{ getLabel(field.menu) }}</SFButton>
          </template>
          <template v-else-if="field.name">
            <span v-if="props.readonly" class="flex h-7 w-28 items-center overflow-hidden rounded bg-page px-2 ring-1 ring-line ring-inset">{{ props.block.options.name }}</span>
            <SFInput v-else v-model="name" class="h-7! w-28! rounded! border-0! bg-page! px-2! py-0! leading-4.5! text-white! ring-1 ring-line ring-inset focus:ring-accent" :aria-label="field.label" @change="saveName" @pointerdown.stop />
          </template>
        </span>
      </template>
      <SFButton
        v-if="line.startsRow && form.canRemoveGroups && line.group !== undefined"
        variant="ghost"
        class="col-start-7 my-1 -mr-1 size-5! min-h-0! rounded! border-0! p-0! text-[10px]! hover:bg-tint-strong!"
        :class="{ 'pointer-events-none': props.readonly }"
        :style="{ ...getLineStyle(line), ...labelStyle }"
        :data-group="line.group"
        :aria-label="localize('remove_group')"
        :title="localize('remove_group')"
        @click="props.workspace.removeBlockGroup(props.block.id, line.group)"
      >
        <SFIcon name="minus" />
      </SFButton>
    </template>
  </span>
  <span
    v-else
    class="inline-flex shrink-0 items-center gap-1.5 border align-middle text-[13px] leading-4.5 font-normal whitespace-nowrap text-white select-none"
    :class="[shapeClass, props.nested ? 'min-h-6' : 'min-h-7 py-px', { 'cursor-grab': !props.readonly, 'opacity-35': dragged, 'ring-2 ring-blue-500': selected }]"
    :style="style"
    @pointerdown="startDrag"
    @contextmenu="openContextMenu"
  >
    <span v-if="props.block.type === 'constant'" class="size-3 rounded-xs border border-white/35" :style="{ background: namedColor }" />
    <template v-for="(part, partIndex) in parts" :key="partIndex">
      <span v-if="part.kind === 'word'" :style="wordStyle">{{ part.text }}</span>
      <template v-else-if="part.kind === 'menu'">
        <span v-if="props.readonly" class="font-bold" :class="{ 'text-xs leading-4.5': !props.compact }">{{ getLabel(part.name) }}</span>
        <SFButton v-else variant="ghost" class="min-h-0! rounded-xs! border-0! p-0! leading-4.5! text-white!" aria-haspopup="menu" @click="openOptionMenu($event, part.name)">{{ getLabel(part.name) }}</SFButton>
      </template>
      <BlockSlot v-else-if="part.kind === 'slot'" v-bind="getSlotProps(part.index)" :workspace="props.workspace" />
      <SFButton
        v-else-if="part.kind === 'add' && !props.compact"
        variant="ghost"
        class="size-4.5! min-h-0! rounded-full! border-0! p-0! text-[9px]! text-white!"
        :class="{ 'pointer-events-none': props.readonly }"
        :style="{ background: tint(32) }"
        :aria-label="localize('add_group')"
        :title="localize('add_group')"
        @click="props.workspace.addBlockGroup(props.block.id)"
      >
        <SFIcon name="plus" />
      </SFButton>
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import { getCSSColor } from '@utils/colors'
import { useLocalize } from '@utils/localization'
import { Constants } from '~/script/constants'
import { getBlockCategory, getBlockParts, getGroupCount, getNodeType, isBlock } from '~/xun/configuration/blocks'
import { getWordColor, mixCategoryColor } from '~/xun/configuration/definitions/categories'
import type { BlockMenuName } from '~/xun/configuration/definitions/types'
import type { TableBlock } from '~/xun/configuration/types'
import BlockSlot from '~/xun/editor/expression/BlockSlot.vue'
import { startBlockDrag, useGroupDrag } from '~/xun/editor/expression/drag'
import { getBlockForm, getFormLines, getOptionLabel, getSlotShape, getSlotValueNames, isForm, type BlockLine } from '~/xun/editor/expression/forms'
import type { BlockExpressionWorkspace } from '~/xun/editor/expression/workspace'

defineOptions({
  name: 'BlockPiece'
})

const props = defineProps<{
  /**
   * Piece to draw, with everything inside it
   */
  block: TableBlock
  /**
   * Workspace the piece is in
   */
  workspace: BlockExpressionWorkspace
  /**
   * Only shows the piece, nothing in it can be used
   */
  readonly?: boolean
  /**
   * Leaves only the title of a piece with a line per field
   */
  compact?: boolean
  /**
   * The piece sits in a slot of another one
   */
  nested?: boolean
  /**
   * Parameter names of the edited function
   */
  parameters?: string[] | null
}>()

const localize = useLocalize('tables')

const groupDrag = useGroupDrag((from, to) => props.workspace.moveBlockGroup(props.block.id, from, to))
const groupMove = groupDrag.move

const typed = ref<string | null>(null)

const variables = computed(() => props.workspace.variables.value)
const form = computed(() => (isForm(props.block, variables.value) ? getBlockForm(props.block, variables.value) : undefined))
const lines = computed(() => (props.compact ? [] : getFormLines(props.block, variables.value)))
const canMoveGroups = computed(() => getGroupCount(props.block, variables.value) > 1)
const parts = computed(() => getBlockParts(props.block, variables.value))
const dragged = computed(() => props.workspace.draggedIds.value.has(props.block.id))
const selected = computed(() => !props.readonly && props.workspace.selected.value === props.block.id)
const type = computed(() => getNodeType(props.block, variables.value))
const category = computed(() => getBlockCategory(props.block.type))
const namedColor = computed(() => getCSSColor(Constants.DEFAULT_CONSTANTS_VALUES.get(`@${props.block.options.constant}`)))

const name = computed({
  get: () => typed.value ?? props.block.options.name ?? '',
  set: (value: string) => {
    typed.value = value
  }
})

const shapeClass = computed(() => {
  if (type.value === 'boolean') {
    return 'rounded-full px-2.5'
  }

  return type.value === 'array' ? 'rounded-xs border-x-3 px-2' : 'rounded px-2'
})

const titleShape = computed(() => {
  if (type.value === 'array') return ''

  if (type.value === 'boolean') {
    return props.compact ? 'rounded-full' : 'rounded-t-[11px]'
  }

  return props.compact ? 'rounded-[5px]' : 'rounded-t-[5px]'
})

function tint(amount: number) {
  return mixCategoryColor(category.value, amount, 'surface')
}

const style = computed(() => ({
  background: tint(13),
  borderColor: tint(50)
}))

const titleStyle = computed(() => ({
  ...wordStyle.value,
  background: tint(20),
  borderColor: tint(30)
}))

const wordStyle = computed(() => ({
  color: getWordColor(category.value)
}))

const labelStyle = computed(() => ({
  color: mixCategoryColor(category.value, 40, 'white')
}))

function getLineStyle(line: BlockLine) {
  return {
    gridRow: line.gridRow,
    ...groupDrag.getStyle(line.group)
  }
}

function getGroupHeight(group: number) {
  return lines.value.filter((line) => line.group === group).length
}

function getFieldClass(line: BlockLine, index: number) {
  if (index > 0) {
    return 'col-start-5'
  }

  const slot = line.fields[0].index
  const isFilled = slot !== undefined && isBlock(props.block.slots[slot] ?? null)

  return line.fields.length > 1 || !isFilled ? 'col-start-3' : 'col-span-4 col-start-3'
}

function getSlotProps(index: number) {
  return {
    node: props.block.slots[index] ?? null,
    address: {
      parent: props.block.id,
      index
    },
    shape: getSlotShape(props.block, index, variables.value),
    valueNames: getSlotValueNames(props.block, index),
    readonly: props.readonly,
    parameters: props.parameters
  } as const
}

function getLabel(menu: BlockMenuName) {
  return getOptionLabel(props.block, menu, variables.value, props.parameters ?? null)
}

function startDrag(event: PointerEvent) {
  if (props.readonly) return

  event.stopPropagation()

  props.workspace.select(props.block.id)

  startBlockDrag([props.workspace], event, props.block, false)
}

function openContextMenu(event: MouseEvent) {
  if (props.readonly) return

  event.preventDefault()
  event.stopPropagation()

  props.workspace.openContextMenu({
    blockId: props.block.id,
    anchor: {
      top: event.clientY,
      bottom: event.clientY,
      left: event.clientX,
      right: event.clientX
    }
  })
}

function saveName() {
  const value = typed.value
  if (value === null) return

  typed.value = null

  props.workspace.setOption(props.block.id, 'name', value.trim())
}

function openOptionMenu(event: MouseEvent, menu: BlockMenuName) {
  props.workspace.openOptionMenu({
    blockId: props.block.id,
    name: menu,
    anchor: (event.currentTarget as HTMLElement).getBoundingClientRect()
  })
}
</script>
