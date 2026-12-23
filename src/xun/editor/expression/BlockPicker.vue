<template>
  <SFDropdownMenu :anchor="props.anchor" :width="348" :max-height="480" float="right" position="bottom" @close="emit('close')" @scroll="loadMore">
    <div class="sticky -top-1 z-10 -mx-1 -mt-1 border-b border-line bg-surface p-1">
      <SFInput v-model="query" type="search" :aria-label="localize('search_blocks')" :placeholder="localize('search_blocks')" @update:model-value="showPage(0)" @focus="selectText" @keydown.enter.prevent="selectPreferred" />
    </div>
    <ul ref="list-ref" role="menu" class="flex flex-col py-1">
      <template v-for="row in renderedItems" :key="row.key">
        <ValueListHeading v-if="row.kind === 'heading'" :title="row.title" :count="row.count" :open="search === '' ? open.has(row.section) : undefined" @toggle="toggle(row.section)" />
        <ValueListItem v-else :swatch="getSwatch(row.node)" :image="getImage(row.node)" :value="describe(row.node)" :active="search !== '' && row.key === preferred?.key" @pointerdown="startDrag($event, row.node)" @select="emit('select', row.node, $event.detail === 0)">
          <BlockPiece v-if="isBlock(row.node)" :block="row.node" :workspace="props.workspace" :parameters="props.parameters" compact readonly />
          <BlockSlot v-else :node="row.node" :address="{ parent: null, index: 0 }" :workspace="props.workspace" shape="value" :value-names="props.valueNames" :parameters="props.parameters" root readonly />
        </ValueListItem>
      </template>
    </ul>
  </SFDropdownMenu>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from 'vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFInput from '@library/SFInput.vue'
import { usePagedList } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { HEADER_FAMILIES, TABLE_EXPRESSION_CONFIG, type HeaderFamily } from '~/script/expression-config'
import { fitsType, getBlockCategory, getBlockTitle, getNodeType, isBlock } from '~/xun/configuration/blocks'
import { copyBlock, createLiteral, isComplete, readLiteral } from '~/xun/configuration/block-expression'
import { getCategoryTitle } from '~/xun/configuration/definitions/categories'
import type { BlockCategory, BlockExpressionScope, BlockMenuOption, BlockValueType, TableBlock, TableNode } from '~/xun/configuration/types'
import { createAvailableBlocks } from '~/xun/editor/expression/available-blocks'
import BlockPiece from '~/xun/editor/expression/BlockPiece.vue'
import BlockSlot from '~/xun/editor/expression/BlockSlot.vue'
import { startBlockDrag } from '~/xun/editor/expression/drag'
import { describeValue, getBlockLabel, getHeaderFamilyTitle } from '~/xun/editor/expression/forms'
import type { BlockExpressionWorkspace } from '~/xun/editor/expression/workspace'
import ValueListHeading from '~/xun/editor/inputs/ValueListHeading.vue'
import ValueListItem from '~/xun/editor/inputs/ValueListItem.vue'

type PickerEntry = {
  key: string
  category: BlockCategory
  node: TableNode
  label: string
  /**
   * Name of the block the search finds it by too, like divide for ÷
   */
  title: string
}

type PickerSection = `category:${BlockCategory}` | `family:${HeaderFamily}`

type PickerGroup = {
  section: PickerSection
  title: string
  entries: PickerEntry[]
}

type PickerRow =
  | {
      kind: 'heading'
      key: string
      section: PickerSection
      title: string
      count: number
    }
  | (PickerEntry & {
      kind: 'entry'
    })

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
  dropWorkspaces: BlockExpressionWorkspace[]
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
  initialSearch?: string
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
  valueNames?: BlockMenuOption[] | null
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

const query = ref(props.initialSearch ?? '')

const listElement = useTemplateRef('list-ref')

const search = computed(() => query.value.trim().toLowerCase())

const blocks = computed((): PickerEntry[] => {
  const variables = props.workspace.variables.value

  const fits = (block: TableBlock) => fitsType(getNodeType(block, variables), props.accepts) && (props.filter?.(block) ?? true)

  const toEntry = (block: TableBlock, category: PickerEntry['category']): PickerEntry => ({
    key: block.id,
    category,
    node: block,
    label: getBlockLabel(block, variables, props.parameters ?? null).toLowerCase(),
    title: getBlockTitle(block.type).toLowerCase()
  })

  const available = createAvailableBlocks(props.scope, variables, props.workspace.tableType.value, !!props.inList)

  return [...(props.locals ?? []).filter(fits).map((block) => toEntry(block, 'local')), ...available.filter(fits).map((block) => toEntry(block, getBlockCategory(block.type)))]
})

const literals = computed((): PickerEntry[] => {
  if (props.blocksOnly) return []

  const typed = readLiteral(query.value, props.accepts)
  const nodes: TableNode[] = typed ? [typed] : []

  if (search.value === '' && props.accepts.includes('color')) {
    nodes.push(createLiteral('color', '#ffa500'))
  }

  if (props.valueNames) {
    nodes.push(...props.valueNames.filter((name) => name.label.toLowerCase().includes(search.value)).map((name) => createLiteral('number', Number(name.value))))
  }

  if (search.value === '' && fitsType('boolean', props.accepts)) {
    nodes.push(createLiteral('boolean', true), createLiteral('boolean', false))
  }

  return nodes.map((node, index) => ({
    key: `literal-${index}`,
    category: 'literal',
    node,
    label: '',
    title: ''
  }))
})

const entries = computed(() => {
  const matches = blocks.value.filter((entry) => entry.label.includes(search.value) || entry.title.includes(search.value))

  if (search.value === '') {
    return [...literals.value, ...matches]
  }

  return [...literals.value, ...matches.filter((entry) => startsWithSearch(entry)), ...matches.filter((entry) => !startsWithSearch(entry))]
})

const SHORT_LIST = 10

const open = reactive(new Set<PickerSection>(entries.value.length <= SHORT_LIST ? entries.value.map((entry) => getSection(entry, getFamily(entry))) : ['category:literal']))

const rows = computed((): PickerRow[] => {
  const shown = entries.value
  const start = shown.findIndex((entry) => getFamily(entry) !== undefined)
  const byFamily = search.value === '' && start !== -1
  const others = shown.filter((entry) => getFamily(entry) === undefined)
  const afterData = others.findIndex((entry, index) => index >= start && entry.category !== 'data')
  const dataEnd = afterData === -1 ? others.length : afterData
  const ordered = byFamily ? [...others.slice(0, dataEnd), ...HEADER_FAMILIES.flatMap((family) => shown.filter((entry) => getFamily(entry) === family)), ...others.slice(dataEnd)] : shown
  const groups: PickerGroup[] = []

  for (const entry of ordered) {
    const family = byFamily ? getFamily(entry) : undefined
    const section = getSection(entry, family)
    const last = groups.at(-1)

    if (last?.section === section) {
      last.entries.push(entry)
    } else {
      groups.push({
        section,
        title: family ? getHeaderFamilyTitle(family) : getCategoryTitle(entry.category),
        entries: [entry]
      })
    }
  }

  return groups.flatMap((group, index): PickerRow[] => {
    const heading: PickerRow = {
      kind: 'heading',
      key: `heading-${index}`,
      section: group.section,
      title: group.title,
      count: group.entries.length
    }

    if (search.value === '' && !open.has(group.section)) return [heading]

    return [
      heading,
      ...group.entries.map((entry): PickerRow => ({
        ...entry,
        kind: 'entry'
      }))
    ]
  })
})

function toggle(section: PickerSection) {
  if (!open.delete(section)) {
    open.add(section)
  }
}

function getFamily(entry: PickerEntry) {
  const node = entry.node
  if (!isBlock(node) || node.type !== 'header') return undefined

  return TABLE_EXPRESSION_CONFIG.find(node.options.header ?? '', 'header')?.family ?? 'other'
}

function getSection(entry: PickerEntry, family: HeaderFamily | undefined): PickerSection {
  return family ? `family:${family}` : `category:${entry.category}`
}

const preferred = computed(() => {
  const isText = (entry: PickerEntry) => !isBlock(entry.node) && entry.node?.kind === 'text'

  return literals.value.find((entry) => !isText(entry)) ?? blocks.value.find((entry) => search.value !== '' && (entry.label === search.value || entry.title === search.value)) ?? entries.value.find((entry) => isBlock(entry.node) && startsWithSearch(entry)) ?? entries.value.at(0)
})

function startsWithSearch(entry: PickerEntry) {
  return entry.label.startsWith(search.value) || entry.title.startsWith(search.value)
}

const { renderedItems, showPage, loadMore } = usePagedList(rows, 40, listElement)

showPage(0)

function startDrag(event: PointerEvent, node: TableNode) {
  if (isBlock(node)) {
    startBlockDrag(props.dropWorkspaces, event, copyBlock(node), true)
  }
}

const values = new Map<string, string>()

function describe(node: TableNode) {
  if (!isBlock(node) || !isComplete(node, props.workspace.variables.value)) return ''

  let value = values.get(node.id)

  if (value === undefined) {
    value = describeValue(props.workspace.evaluate(node)) ?? ''
    values.set(node.id, value)
  }

  return value
}

function getSwatch(node: TableNode) {
  if (getNodeType(node, props.workspace.variables.value) !== 'color') return undefined

  return (isBlock(node) ? describe(node) : String(node?.value ?? '')) || undefined
}

function getImage(node: TableNode) {
  return getNodeType(node, props.workspace.variables.value) === 'image' ? describe(node) || undefined : undefined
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
