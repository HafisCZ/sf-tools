import { globalLocalize, hasTranslation } from '@utils/localization'
import { CATEGORIES, type CategorizedBlockId } from './definitions/categories'
import { call } from './definitions/templates'
import type { BlockContext, BlockDefinition, BlockId, BlockMenuName, BlockOptionMenu, BlockReads, BlockSlotPart, BlockTemplate } from './definitions/types'
import { getLocalKey } from './definitions/variables'
import type { BlockCategory, BlockOption, BlockPart, BlockValueType, TableBlock, TableNode, TableVariable } from './types'

const blocks: Partial<Record<BlockId, BlockDefinition>> = {}
const categories: Partial<Record<BlockId, BlockCategory>> = {}

for (const category of CATEGORIES) {
  Object.assign(blocks, category.blocks)

  for (const type of Object.keys(category.blocks) as BlockId[]) {
    categories[type] = category.id
  }
}

export const BLOCKS: Record<BlockId, BlockDefinition> = blocks as Record<CategorizedBlockId, BlockDefinition>

const BLOCK_CATEGORIES = categories as Record<BlockId, BlockCategory>

export const BLOCK_IDS = Object.keys(BLOCKS) as BlockId[]

export function getBlockCategory(type: BlockId) {
  return BLOCK_CATEGORIES[type]
}

export function isBlock(node: TableNode): node is TableBlock {
  return node !== null && 'slots' in node
}

export function getBlockReads(block: TableBlock): BlockReads | undefined {
  const reads = BLOCKS[block.type].reads

  return typeof reads === 'function' ? reads(block) : reads
}

export function getBlockTitle(type: BlockId) {
  return globalLocalize(`tables.blocks.${type}.title`)
}

export function hasBlockTitle(type: BlockId) {
  return hasTranslation(`tables.blocks.${type}.title`)
}
export function getFamilyMembers(block: TableBlock): BlockId[] {
  const family = BLOCKS[block.type].family

  return family ? BLOCK_IDS.filter((type) => BLOCKS[type].family === family) : []
}

export function getNodeType(node: TableNode, variables: TableVariable[]): BlockValueType {
  if (!isBlock(node)) {
    return node?.kind ?? 'any'
  }

  const output = BLOCKS[node.type].output

  return typeof output === 'function' ? output(node, { variables, getType: getNodeType }) : output
}

export function fitsType(type: BlockValueType, accepts: BlockValueType[]) {
  return type === 'any' || accepts.includes('any') || accepts.includes('boolean') || accepts.includes(type) || (type === 'object' && accepts.includes('array')) || (type === 'text' && accepts.includes('image')) || (type === 'image' && accepts.includes('text'))
}

const NO_CONTEXT: BlockContext = {
  variables: [],
  parameters: null,
  tableType: null,
  whole: false
}

export function getReferenceOption(block: TableBlock): BlockOptionMenu | undefined {
  const menus = BLOCKS[block.type].menus ?? {}

  for (const name of Object.keys(menus) as BlockOptionMenu[]) {
    const menu = menus[name]

    if (menu?.names && !menu.options(block, NO_CONTEXT).some((option) => option.value === block.options[name])) {
      return name
    }
  }

  return undefined
}

export function getMenuOptions(block: TableBlock, name: BlockMenuName, context: BlockContext): BlockOption[] {
  if (name === 'type') {
    return getFamilyMembers(block).map((type) => ({ value: type, label: globalLocalize(`tables.blocks.${type}.short`) }))
  }

  const options = BLOCKS[block.type].menus?.[name]?.options(block, context) ?? []

  return getReferenceOption(block) === name ? [...options, { value: block.options[name] ?? '', label: block.options.name || '?' }] : options
}

export function getMenuLabel(block: TableBlock, name: BlockMenuName, context: BlockContext) {
  const value = name === 'type' ? block.type : block.options[name]

  return getMenuOptions(block, name, context).find((option) => option.value === value)?.label ?? '?'
}

function getTemplates(block: TableBlock, variables: TableVariable[]) {
  const parts = BLOCKS[block.type].parts
  const templates = typeof parts === 'function' ? parts(block, variables) : parts
  const index = templates.findIndex((part) => part.kind === 'entries')

  return {
    lead: index === -1 ? templates : templates.slice(0, index),
    tail: index === -1 ? [] : templates.slice(index + 1)
  }
}

function countSlots(parts: BlockTemplate[] = []) {
  return parts.filter((part) => part.kind === 'slot').length
}

export function getGroupCount(block: TableBlock, variables: TableVariable[]) {
  const entries = BLOCKS[block.type].entries
  if (!entries) return 0

  const templates = getTemplates(block, variables)

  return (block.slots.length - countSlots(templates.lead) - countSlots(templates.tail)) / countSlots(entries.parts)
}

export function getGroupRange(block: TableBlock, group: number, variables: TableVariable[]) {
  const size = countSlots(BLOCKS[block.type].entries?.parts)

  return {
    start: countSlots(getTemplates(block, variables).lead) + group * size,
    size
  }
}

export function createSlots(block: TableBlock, variables: TableVariable[]): TableNode[] {
  const entries = BLOCKS[block.type].entries
  const templates = getTemplates(block, variables)
  const count = countSlots(templates.lead) + (entries?.initial ?? 0) * countSlots(entries?.parts) + countSlots(templates.tail)

  return Array.from({ length: count }, () => null)
}

function getSlotLabel(block: TableBlock, part: BlockSlotPart, group: number | null) {
  if (part.text !== null) return part.text

  const number = (group ?? 0) + 1
  const key = (group !== null && group > 0 && part.next) || part.label

  return key === '#' ? String(number) : globalLocalize(`tables.blocks.${block.type}.labels.${key}`, { number })
}

export function getBlockParts(block: TableBlock, variables: TableVariable[]): BlockPart[] {
  const entries = BLOCKS[block.type].entries
  const templates = getTemplates(block, variables)
  const groups = getGroupCount(block, variables)
  const parts: BlockPart[] = []

  let index = 0

  const push = (templateParts: BlockTemplate[], group: number | null) => {
    for (const part of templateParts) {
      if (part.kind === 'slot') {
        parts.push({ kind: 'slot', index: index++, group, accepts: part.accepts, label: getSlotLabel(block, part, group), loop: part.loop, named: part.named, optional: part.optional })
      } else if (part.kind === 'word') {
        parts.push({ kind: 'word', text: globalLocalize(`tables.blocks.${block.type}.words.${(group !== null && group > 0 && part.next) || part.word}`) })
      } else if (part.kind === 'menu') {
        parts.push({ kind: 'menu', name: part.name, group })
      } else if (part.kind === 'name') {
        parts.push({ kind: 'name', label: globalLocalize(`tables.blocks.${block.type}.labels.${part.label}`) })
      }
    }
  }

  push(templates.lead, null)

  for (let group = 0; group < groups; group++) {
    if (group > 0) {
      push(entries?.between ?? [], group)
    }

    push(entries?.parts ?? [], group)
  }

  push(templates.tail, null)

  if (entries) {
    parts.push({ kind: 'add' })
  }

  return parts
}

export function getNodeLabel(node: TableNode, variables: TableVariable[]) {
  if (!isBlock(node)) {
    return node?.value
  }

  const first = getBlockParts(node, variables)[0]
  if (first?.kind !== 'menu' || first.name === 'type') return undefined

  return getMenuLabel(node, first.name, { ...NO_CONTEXT, variables })
}

function getLiteralText(value: number | string | boolean) {
  if (typeof value === 'string') {
    return `'${value.replace(/'/g, "\\'")}'`
  } else if (typeof value === 'boolean') {
    return String(value)
  }

  const text = String(value).includes('e') ? value.toFixed(12) : String(value)

  return value < 0 ? `(${text})` : text
}

export function compileNode(node: TableNode, variables: TableVariable[], depth = 0): string {
  if (node === null) {
    return 'undefined'
  } else if (!isBlock(node)) {
    return getLiteralText(node.value)
  }

  const slots = getBlockParts(node, variables).filter((part) => part.kind === 'slot')

  const args = slots.map((part) => {
    const text = compileNode(node.slots[part.index] ?? null, variables, part.loop ? depth + 1 : depth)

    return part.loop ? call('let', getLocalKey(node.id), 'this', text) : text
  })

  return BLOCKS[node.type].compile(args, node, { variables, depth })
}
