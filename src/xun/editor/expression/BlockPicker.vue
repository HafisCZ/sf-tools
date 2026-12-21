<template>
  <SFDropdownMenu :anchor="props.anchor" :width="380" float="right" position="bottom" @close="emit('close')" @scroll="loadMore">
    <div class="sticky -top-1 z-10 -mx-1 -mt-1 border-b border-line bg-surface p-1">
      <SFInput v-model="query" type="search" :aria-label="localize('search_blocks')" :placeholder="localize('search_blocks')" @update:model-value="changeQuery" @focus="selectText" @keydown.enter.prevent="selectPreferred" />
      <div v-if="categories.length > 1" class="flex flex-wrap gap-1 px-0.5 pt-2 pb-1" role="group" :aria-label="localize('categories')">
        <SFButton
          v-for="entry in ['all', ...categories] as const"
          :key="entry"
          variant="ghost"
          class="min-h-0! rounded-full! border-line! px-2.5! py-0.5! text-xs! leading-4.5!"
          :class="entry === category ? 'border-accent/50! bg-accent-tint! text-accent!' : 'font-normal! text-muted!'"
          :aria-pressed="entry === category"
          @click="selectCategory(entry)"
        >
          {{ entry === 'all' ? localize('all') : localize(`block_categories.${entry}`) }}
        </SFButton>
      </div>
    </div>
    <ul ref="list-ref" role="menu" class="flex flex-col">
      <template v-for="(entry, index) in renderedItems" :key="entry.key">
        <li v-if="entry.heading !== renderedItems[index - 1]?.heading" role="presentation" class="px-3 pt-2 pb-1 text-xs font-bold text-muted">{{ entry.heading }}</li>
        <li role="none">
          <SFButton variant="ghost" block role="menuitem" class="justify-start! px-2! py-1! font-normal!" :class="{ 'bg-accent-tint!': search !== '' && entry === preferred }" @pointerdown="startDrag($event, entry.node)" @click="emit('select', entry.node, $event.detail === 0)">
            <span class="shrink-0">
              <BlockPiece v-if="isBlock(entry.node)" :block="entry.node" :workspace="props.workspace" :parameters="props.parameters" compact readonly />
              <BlockSlot v-else :node="entry.node" :address="{ parent: null, index: 0 }" :workspace="props.workspace" shape="value" :names="props.names" :parameters="props.parameters" root readonly />
            </span>
            <span class="ml-auto min-w-0 truncate text-muted">{{ describe(entry.node) }}</span>
          </SFButton>
        </li>
      </template>
    </ul>
  </SFDropdownMenu>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFInput from '@library/SFInput.vue'
import { usePagedList } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { HEADER_FAMILIES, TABLE_EXPRESSION_CONFIG } from '~/script/expression-config'
import { fitsType, getBlockCategory, getNodeType, isBlock } from '~/xun/configuration/blocks'
import { CATEGORIES } from '~/xun/configuration/definitions/categories'
import { copyBlock, createLiteral, isComplete } from '~/xun/configuration/block-expression'
import type { BlockCategory, BlockExpressionScope, BlockOption, BlockValueType, TableBlock, TableNode } from '~/xun/configuration/types'
import { createAvailableBlocks } from '~/xun/editor/expression/block-list'
import BlockPiece from '~/xun/editor/expression/BlockPiece.vue'
import BlockSlot from '~/xun/editor/expression/BlockSlot.vue'
import { startBlockDrag } from '~/xun/editor/expression/drag'
import { describeValue, getBlockLabel } from '~/xun/editor/expression/forms'
import type { BlockExpressionWorkspace } from '~/xun/editor/expression/workspace'

type PickerEntry = {
  key: string
  category: BlockCategory
  node: TableNode
  label: string
}

type ShownEntry = PickerEntry & {
  heading: string
}

defineOptions({
  name: 'BlockPicker'
})

const props = defineProps<{
  /**
   * Edges of the slot or the point the list opens from
   */
  anchor: Rectangle
  /**
   * Workspace the pieces are picked for
   */
  workspace: BlockExpressionWorkspace
  /**
   * Workspaces a piece can be dragged into, the one it starts with first
   */
  targets: BlockExpressionWorkspace[]
  /**
   * Types that fit, only those are listed
   */
  accepts: BlockValueType[]
  /**
   * What the edited field can use
   */
  scope: BlockExpressionScope
  /**
   * Text the search starts with
   */
  start?: string
  /**
   * Leaves out typed values
   */
  blocksOnly?: boolean
  /**
   * Further condition for a piece to be listed
   */
  filter?: (block: TableBlock) => boolean
  /**
   * Names offered instead of numbers, like classes
   */
  names?: BlockOption[] | null
  /**
   * The place is worked out per item of a list
   */
  inList?: boolean
  /**
   * Parameter names of the edited function
   */
  parameters?: string[] | null
  /**
   * Pieces for the names given further up that the slot can use
   */
  locals?: TableBlock[]
}>()

const emit = defineEmits<{
  /**
   * A piece or a typed value was chosen, keyboard is true when it was chosen with Enter
   */
  select: [node: TableNode, keyboard: boolean]
  /**
   * The list should go away
   */
  close: []
}>()

const localize = useLocalize('tables')

const query = ref(props.start ?? '')

const listElement = useTemplateRef('list-ref')

const search = computed(() => query.value.trim().toLowerCase())

const blocks = computed((): PickerEntry[] => {
  const variables = props.workspace.variables.value

  const fits = (block: TableBlock) => fitsType(getNodeType(block, variables), props.accepts) && (props.filter?.(block) ?? true)

  const toEntry = (block: TableBlock, category: PickerEntry['category']): PickerEntry => ({
    key: block.id,
    category,
    node: block,
    label: getBlockLabel(block, variables, props.parameters ?? null).toLowerCase()
  })

  const available = createAvailableBlocks(props.scope, variables, props.workspace.tableType.value, !!props.inList)

  return [...(props.locals ?? []).filter(fits).map((block) => toEntry(block, 'local')), ...available.filter(fits).map((block) => toEntry(block, getBlockCategory(block.type)))]
})

const literals = computed((): PickerEntry[] => {
  if (props.blocksOnly) return []

  const text = query.value.trim()
  const number = Number(text)
  const nodes: TableNode[] = []

  if (text !== '' && !isNaN(number) && fitsType('number', props.accepts)) {
    nodes.push(createLiteral('number', number))
  }

  if ((fitsType('color', props.accepts) && /^#[0-9a-f]{6}$/i.test(text)) || (text === '' && props.accepts.includes('color'))) {
    nodes.push(createLiteral('color', text === '' ? '#ffa500' : text.toLowerCase()))
  }

  if (fitsType('text', props.accepts) && text !== '') {
    nodes.push(createLiteral('text', text))
  }

  if (props.names) {
    nodes.push(...props.names.filter((name) => name.label.toLowerCase().includes(search.value)).map((name) => createLiteral('number', Number(name.value))))
  }

  if (fitsType('boolean', props.accepts)) {
    const answers = [true, false].map((value) => ({ value, label: localize.global(value ? 'general.yes' : 'general.no').toLowerCase() }))

    nodes.push(...answers.filter((answer) => answer.label.startsWith(search.value)).map((answer) => createLiteral('boolean', answer.value)))
  }

  return nodes.map((node, index) => ({
    key: `literal-${index}`,
    category: 'literal',
    node,
    label: ''
  }))
})

const entries = computed(() => {
  const matches = blocks.value.filter((entry) => entry.label.includes(search.value))

  if (search.value === '') {
    return [...literals.value, ...matches]
  }

  return [...literals.value, ...matches.filter((entry) => entry.label.startsWith(search.value)), ...matches.filter((entry) => !entry.label.startsWith(search.value))]
})

const category = ref<PickerEntry['category'] | 'all'>('all')

const categories = computed(() => CATEGORIES.map((entry) => entry.id).filter((id) => entries.value.some((entry) => entry.category === id)))

const shownEntries = computed((): ShownEntry[] => {
  const shown = category.value === 'all' ? entries.value : entries.value.filter((entry) => entry.category === category.value)
  const start = shown.findIndex((entry) => getFamily(entry) !== undefined)

  if (search.value !== '' || start === -1) {
    return shown.map((entry) => ({ ...entry, heading: localize(`block_categories.${entry.category}`) }))
  }

  const others = shown.filter((entry) => getFamily(entry) === undefined)
  const values = HEADER_FAMILIES.flatMap((family) => shown.filter((entry) => getFamily(entry) === family))

  return [...others.slice(0, start), ...values, ...others.slice(start)].map((entry) => {
    const family = getFamily(entry)

    return { ...entry, heading: localize(family ? `value_sections.${family}` : `block_categories.${entry.category}`) }
  })
})

function getFamily(entry: PickerEntry) {
  const node = entry.node
  if (!isBlock(node) || node.type !== 'header') return undefined

  return TABLE_EXPRESSION_CONFIG.find(node.options.header ?? '', 'header')?.family ?? 'other'
}

const preferred = computed(() => {
  const isText = (entry: PickerEntry) => !isBlock(entry.node) && entry.node?.kind === 'text'

  return literals.value.find((entry) => !isText(entry)) ?? blocks.value.find((entry) => search.value !== '' && entry.label === search.value) ?? entries.value.find((entry) => isBlock(entry.node) && entry.label.startsWith(search.value)) ?? entries.value.at(0)
})

const { renderedItems, showPage, loadMore } = usePagedList(shownEntries, 40, listElement)

showPage(0)

function changeQuery() {
  category.value = 'all'

  showPage(0)
}

function selectCategory(value: PickerEntry['category'] | 'all') {
  category.value = value

  showPage(0)
}

function startDrag(event: PointerEvent, node: TableNode) {
  if (isBlock(node)) {
    startBlockDrag(props.targets, event, copyBlock(node), true)
  }
}

function describe(node: TableNode) {
  return isBlock(node) && isComplete(node, props.workspace.variables.value) ? describeValue(props.workspace.evaluate(node)) : ''
}

function selectText(event: FocusEvent) {
  ;(event.target as HTMLInputElement).select()
}

function selectPreferred() {
  if (preferred.value) {
    emit('select', preferred.value.node, true)
  }
}
</script>
