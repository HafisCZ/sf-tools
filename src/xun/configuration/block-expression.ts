import { randomHash } from '@utils/hash'
import { globalLocalize } from '@utils/localization'
import { cloneData } from '@utils/utils'
import { BLOCKS, compileNode, createSlots, fitsType, getBlockParts, getGroupCount, getGroupRange, getLocalOption, getMenuOptions, getNodeType, isBlock } from './blocks'
import type { BlockId, BlockOptionMenuName, BlockOptions } from './definitions/types'
import type { BlockExpression, BlockValueType, TableBlock, TableLiteral, TableNode, TableVariable } from './types'

export type SlotAddress = {
  /**
   * Null is the value of the field itself
   */
  parent: string | null
  index: number
}

export function createBlockExpression(root: TableNode = null): BlockExpression {
  return {
    root,
    loose: []
  }
}

export function createBlock(type: BlockId, options: BlockOptions = {}, slots?: TableNode[], variables: TableVariable[] = []): TableBlock {
  const block: TableBlock = {
    id: randomHash(),
    type,
    options,
    slots: []
  }

  for (const name of Object.keys(BLOCKS[type].menus ?? {}) as BlockOptionMenuName[]) {
    block.options[name] ??=
      getMenuOptions(block, name, {
        variables,
        parameters: null,
        tableType: null,
        table: false
      })[0]?.value ?? ''
  }

  block.slots = slots ?? createSlots(block, variables)

  return block
}

export function createLiteral(kind: TableLiteral['kind'], value: TableLiteral['value']): TableLiteral {
  return {
    kind,
    value
  }
}

function getAnswerWord(value: boolean) {
  return globalLocalize(value ? 'general.yes' : 'general.no').toLowerCase()
}

export function readLiteral(text: string, accepts: BlockValueType[]) {
  const typed = text.trim()
  if (typed === '') return null

  const lower = typed.toLowerCase()
  const number = Number(typed)
  const answer = [true, false].find((value) => getAnswerWord(value) === lower || (accepts.includes('boolean') && getAnswerWord(value).startsWith(lower)))

  const readings = [answer === undefined ? null : createLiteral('boolean', answer), isNaN(number) ? null : createLiteral('number', number), /^#[0-9a-f]{6}$/i.test(typed) ? createLiteral('color', lower) : null, createLiteral('text', typed)]

  return readings.find((literal) => literal !== null && fitsType(literal.kind, accepts)) ?? null
}

export function castLiteral(literal: TableLiteral, accepts: BlockValueType[]) {
  if (fitsType(literal.kind, accepts)) return literal

  return readLiteral(literal.kind === 'boolean' ? getAnswerWord(literal.value === true) : String(literal.value), accepts)
}

export function fitNode(node: TableBlock | TableLiteral, accepts: BlockValueType[], variables: TableVariable[]) {
  if (!isBlock(node)) return castLiteral(node, accepts)

  return fitsType(getNodeType(node, variables), accepts) ? node : null
}

export function compileBlockExpression(expression: BlockExpression, variables: TableVariable[]) {
  return expression.root === null ? '' : compileNode(expression.root, variables)
}

export function getHeaderName(expression: BlockExpression) {
  return isBlock(expression.root) && expression.root.type === 'header' ? expression.root.options.header : undefined
}

export function isRowIndex(expression: BlockExpression) {
  return isBlock(expression.root) && expression.root.type === 'row_index'
}

export function getBlocks(node: TableNode): TableBlock[] {
  return isBlock(node) ? [node, ...node.slots.flatMap(getBlocks)] : []
}

function getAllBlocks(expression: BlockExpression) {
  return [expression.root, ...expression.loose.map((entry) => entry.block)].flatMap(getBlocks)
}

export function findBlock(expression: BlockExpression, id: string) {
  return getAllBlocks(expression).find((block) => block.id === id)
}

export function findBlockExpressions(data: unknown): BlockExpression[] {
  if (Array.isArray(data)) return data.flatMap(findBlockExpressions)

  if (typeof data !== 'object' || data === null) return []

  return 'root' in data && 'loose' in data ? [data as BlockExpression] : Object.values(data).flatMap(findBlockExpressions)
}

export function removeCallSlot(expression: BlockExpression, variableId: number, index: number) {
  for (const block of getAllBlocks(expression)) {
    if (block.type === 'table_function' && block.options.function === String(variableId)) {
      block.slots.splice(index, 1)
    }
  }
}

export function removeParameterPieces(expression: BlockExpression, index: number) {
  for (const block of getAllBlocks(expression)) {
    if (block.type !== 'parameter') continue

    const position = Number(block.options.parameter)

    if (position === index) {
      removeBlock(expression, block.id)
    } else if (position > index) {
      block.options.parameter = String(position - 1)
    }
  }
}

export function findAddress(expression: BlockExpression, id: string): SlotAddress | undefined {
  if (isBlock(expression.root) && expression.root.id === id) {
    return {
      parent: null,
      index: 0
    }
  }

  for (const block of getAllBlocks(expression)) {
    const index = block.slots.findIndex((node) => isBlock(node) && node.id === id)

    if (index !== -1) {
      return {
        parent: block.id,
        index
      }
    }
  }

  return undefined
}

export function getNode(expression: BlockExpression, address: SlotAddress): TableNode {
  return address.parent === null ? expression.root : (findBlock(expression, address.parent)?.slots[address.index] ?? null)
}

export function setNode(expression: BlockExpression, address: SlotAddress, node: TableNode) {
  if (address.parent === null) {
    expression.root = node
    return
  }

  const parent = findBlock(expression, address.parent)
  if (!parent) return

  while (parent.slots.length < address.index) {
    parent.slots.push(null)
  }

  parent.slots[address.index] = node
}

export function removeBlock(expression: BlockExpression, id: string) {
  const address = findAddress(expression, id)

  if (address) {
    setNode(expression, address, null)
  } else {
    expression.loose = expression.loose.filter((entry) => entry.block.id !== id)
  }
}

export function replaceBlock(expression: BlockExpression, id: string, node: TableBlock) {
  const address = findAddress(expression, id)

  if (address) {
    setNode(expression, address, node)
  } else {
    expression.loose = expression.loose.map((entry) => (entry.block.id === id ? { ...entry, block: node } : entry))
  }
}

export function copyBlock(block: TableBlock): TableBlock {
  const copy = cloneData(block)
  const blocks = getBlocks(copy)
  const ids = new Map(blocks.map((entry) => [entry.id, randomHash()]))

  for (const entry of blocks) {
    entry.id = ids.get(entry.id) ?? randomHash()

    const option = getLocalOption(entry)
    const reference = option ? entry.options[option] : undefined

    if (option && reference !== undefined && ids.has(reference)) {
      entry.options[option] = ids.get(reference)
    }
  }

  return copy
}

export function addGroup(block: TableBlock, variables: TableVariable[]) {
  const range = getGroupRange(block, getGroupCount(block, variables), variables)

  block.slots.splice(range.start, 0, ...Array.from({ length: range.size }, () => null))
}

export function removeGroup(block: TableBlock, group: number, variables: TableVariable[]) {
  const range = getGroupRange(block, group, variables)

  block.slots.splice(range.start, range.size)
}

export function moveGroup(block: TableBlock, from: number, to: number, variables: TableVariable[]) {
  const source = getGroupRange(block, from, variables)
  const slots = block.slots.splice(source.start, source.size)

  block.slots.splice(getGroupRange(block, to, variables).start, 0, ...slots)
}

export function changeBlockType(block: TableBlock, type: BlockId, variables: TableVariable[]) {
  const slots = block.slots

  block.type = type

  if (!BLOCKS[type].group) {
    block.slots = createSlots(block, variables).map((_, index) => slots[index] ?? null)
  }

  block.slots = block.slots.map((node, index) => (node === null || isBlock(node) ? node : castLiteral(node, getSlotPart(block, index, variables)?.accepts ?? [])))
}

export function findFittingSlot(block: TableBlock, type: BlockValueType, variables: TableVariable[]) {
  return getBlockParts(block, variables)
    .filter((part) => part.kind === 'slot')
    .find((part) => fitsType(type, part.accepts))?.index
}

export function getSlotPart(block: TableBlock, index: number, variables: TableVariable[]) {
  return getBlockParts(block, variables)
    .filter((part) => part.kind === 'slot')
    .find((part) => part.index === index)
}

type SlotEntry = {
  address: SlotAddress | null
  node: TableNode
}

function getSlotEntries(block: TableBlock, variables: TableVariable[]): SlotEntry[] {
  return getBlockParts(block, variables)
    .filter((part) => part.kind === 'slot')
    .flatMap((part) => {
      const node = block.slots[part.index] ?? null
      const address = {
        parent: block.id,
        index: part.index
      }

      return [{ address, node }, ...(isBlock(node) ? getSlotEntries(node, variables) : [])]
    })
}

export function findNextEmptySlot(expression: BlockExpression, placed: SlotAddress | string, variables: TableVariable[]) {
  const root = {
    address: {
      parent: null,
      index: 0
    },
    node: expression.root
  }

  const trees = [[root, ...(isBlock(expression.root) ? getSlotEntries(expression.root, variables) : [])], ...expression.loose.map((entry) => [{ address: null, node: entry.block }, ...getSlotEntries(entry.block, variables)])]

  const isPlaced = (entry: SlotEntry) => (typeof placed === 'string' ? isBlock(entry.node) && entry.node.id === placed : entry.address?.parent === placed.parent && entry.address.index === placed.index)

  for (const tree of trees) {
    const start = tree.findIndex(isPlaced)

    if (start !== -1) {
      return tree.slice(start + 1).find((entry) => entry.node === null)?.address ?? undefined
    }
  }

  return undefined
}

export function isComplete(node: TableNode, variables: TableVariable[]): boolean {
  if (!isBlock(node)) return node !== null

  return getBlockParts(node, variables).every((part) => {
    if (part.kind !== 'slot') return true

    const child = node.slots[part.index] ?? null

    return (child === null && part.optional) || isComplete(child, variables)
  })
}

export function getFreeLocalName(taken: string[]) {
  const base = globalLocalize('tables.default_item_name')

  let number = 1

  while (taken.includes(number === 1 ? base : `${base} ${number}`)) {
    number++
  }

  return number === 1 ? base : `${base} ${number}`
}

export function nameLoops(expression: BlockExpression, variables: TableVariable[]) {
  const visit = (node: TableNode, names: string[]) => {
    if (!isBlock(node)) return

    const slots = getBlockParts(node, variables).filter((part) => part.kind === 'slot')

    if (slots.some((part) => part.loop) && !node.options.name) {
      node.options.name = getFreeLocalName(names)
    }

    for (const part of slots) {
      const name = node.options.name

      visit(node.slots[part.index] ?? null, part.hasLocal && name ? [...names, name] : names)
    }
  }

  visit(expression.root, [])

  for (const entry of expression.loose) {
    visit(entry.block, [])
  }
}
