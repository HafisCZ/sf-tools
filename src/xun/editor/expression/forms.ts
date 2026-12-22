import { globalLocalize } from '@utils/localization'
import { BLOCKS, getBlockParts, getBlockTitle, getGroupCount, getMenuLabel, isBlock } from '~/xun/configuration/blocks'
import { getValueNames } from '~/xun/configuration/definitions/data'
import type { BlockMenuName, BlockOptionMenu } from '~/xun/configuration/definitions/types'
import { getSlotPart } from '~/xun/configuration/block-expression'
import type { BlockOption, BlockPart, TableBlock, TableLiteral, TableNode, TableVariable } from '~/xun/configuration/types'

export type BlockFormField = {
  label: string
  index?: number
  menu?: BlockMenuName
  name?: boolean
}

type BlockFormRow = {
  fields: BlockFormField[]
  group?: number
}

type BlockForm = {
  title: string
  titleMenu?: BlockMenuName
  rows: BlockFormRow[]
  add?: string
  removable: boolean
}

export type BlockLine = {
  fields: BlockFormField[]
  row: number
  group?: number
  starts: boolean
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function getOptionLabel(block: TableBlock, name: BlockMenuName, variables: TableVariable[], parameters: string[] | null) {
  return getMenuLabel(block, name, {
    variables,
    parameters,
    tableType: null,
    whole: false
  })
}

function getRow(block: TableBlock, part: BlockPart, titleMenu: BlockMenuName | undefined): BlockFormRow | undefined {
  if (part.kind === 'slot' && part.group === null) {
    return { fields: [{ label: part.label, index: part.index }] }
  } else if (part.kind === 'name') {
    return { fields: [{ label: part.label, name: true }] }
  } else if (part.kind === 'menu' && part.group === null && part.name !== titleMenu) {
    return { fields: [{ label: globalLocalize(`tables.blocks.${block.type}.labels.${part.name}`), menu: part.name }] }
  }

  return undefined
}

export function getBlockForm(block: TableBlock, variables: TableVariable[]): BlockForm | undefined {
  const definition = BLOCKS[block.type]
  const parts = getBlockParts(block, variables)
  if (!parts.some((part) => part.kind === 'slot' || part.kind === 'add')) return undefined

  const titleMenu = definition.form?.title ? undefined : parts.find((part) => part.kind === 'menu')?.name
  const lead: BlockFormRow[] = []
  const groups: BlockFormRow[] = []
  const tail: BlockFormRow[] = []

  for (const part of parts) {
    if (part.kind === 'slot' && part.group !== null) {
      const row = groups[part.group] ?? { fields: [], group: part.group }

      groups[part.group] = row
      row.fields.push({ label: part.label, index: part.index })
      continue
    }

    const row = getRow(block, part, titleMenu)
    if (!row) continue

    if (groups.length > 0) {
      tail.push(row)
    } else {
      lead.push(row)
    }
  }

  const ordered = definition.form?.order?.map((index) => lead[index]) ?? lead
  const rows = [...ordered, ...groups, ...tail]

  if (rows.length === 0 && !definition.entries) return undefined

  return {
    title: titleMenu && titleMenu !== 'type' ? getOptionLabel(block, titleMenu, variables, null) : getBlockTitle(block.type),
    titleMenu,
    rows,
    add: definition.entries && globalLocalize(`tables.blocks.${block.type}.add`),
    removable: getGroupCount(block, variables) > (definition.entries?.minimum ?? 0)
  }
}

function isAlwaysForm(block: TableBlock) {
  return !!BLOCKS[block.type].form?.always
}

function getPartLength(part: BlockPart, block: TableBlock, variables: TableVariable[]) {
  if (part.kind === 'word') {
    return part.text.length + 1
  } else if (part.kind === 'menu') {
    return getOptionLabel(block, part.name, variables, null).length + 3
  } else if (part.kind === 'slot') {
    return getLength(block.slots[part.index] ?? null, variables)
  }

  return part.kind === 'name' ? 0 : 3
}

function getLength(node: TableNode, variables: TableVariable[]): number {
  if (isBlock(node)) {
    return getBlockParts(node, variables).reduce((sum, part) => sum + getPartLength(part, node, variables), 3)
  }

  return node === null ? 5 : String(node.value).length + 3
}

const LINE_LENGTH = 68

export function isForm(node: TableNode, variables: TableVariable[]): boolean {
  if (!isBlock(node) || !getBlockForm(node, variables)) return false

  const entries = BLOCKS[node.type].entries

  return isAlwaysForm(node) || (!!entries && getGroupCount(node, variables) > entries.initial) || node.slots.some((child) => isForm(child, variables)) || getLength(node, variables) > LINE_LENGTH
}

export function getFormLines(block: TableBlock, variables: TableVariable[]): BlockLine[] {
  const form = getBlockForm(block, variables)
  if (!form) return []

  const isBig = (field: BlockFormField) => field.index !== undefined && isForm(block.slots[field.index] ?? null, variables)
  const lines: BlockLine[] = []

  for (const row of form.rows) {
    const fields = row.fields.some(isBig) ? row.fields.map((field) => [{ ...field, label: capitalize(field.label) }]) : [row.fields]

    fields.forEach((entries, index) => {
      lines.push({
        fields: entries,
        row: lines.length + 2,
        group: row.group,
        starts: index === 0
      })
    })
  }

  return lines
}

export function getBlockLabel(block: TableBlock, variables: TableVariable[], parameters: string[] | null) {
  const written = getBlockParts(block, variables).map((part) => (part.kind === 'word' ? part.text : part.kind === 'menu' ? getOptionLabel(block, part.name, variables, parameters) : ''))
  const form = isAlwaysForm(block) ? getBlockForm(block, variables) : undefined

  return (form ? [form.title, ...written] : written).join(' ').trim()
}

export function getSlotShape(block: TableBlock, index: number, variables: TableVariable[]) {
  const accepts = getSlotPart(block, index, variables)?.accepts ?? ['any']

  if (accepts.length > 1) return 'value'

  return accepts[0] === 'boolean' ? 'condition' : accepts[0] === 'array' ? 'array' : 'value'
}

export function getSlotNames(block: TableBlock, index: number) {
  if (BLOCKS[block.type].family !== 'comparison') return null

  const other = block.slots[1 - index] ?? null
  if (!isBlock(other)) return null

  for (const name of Object.keys(BLOCKS[other.type].menus ?? {}) as BlockOptionMenu[]) {
    const value = other.options[name]
    const names = value ? getValueNames(value) : null

    if (names) return names
  }

  return null
}

export function getLiteralLabel(node: TableLiteral, names?: BlockOption[] | null) {
  const value = node.value

  if (typeof value === 'boolean') {
    return globalLocalize(value ? 'general.yes' : 'general.no')
  }

  return names?.find((name) => name.value === String(value))?.label ?? (node.kind === 'color' ? String(value).toUpperCase() : String(value))
}

export function describeValue(value: unknown): string | undefined {
  if (value == undefined) {
    return undefined
  } else if (typeof value === 'number') {
    return String(Math.round(value * 10000) / 10000)
  } else if (Array.isArray(value)) {
    return value.length <= 20 && value.every((entry) => typeof entry !== 'object') ? `[${value.join(', ')}]` : `[${value.length}]`
  } else if (typeof value === 'boolean') {
    return globalLocalize(value ? 'general.yes' : 'general.no')
  }

  return typeof value === 'object' ? '{ }' : String(value)
}
