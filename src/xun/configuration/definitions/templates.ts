import type { BlockMenuOption, BlockValueType, TableBlock } from '~/xun/configuration/types'
import type { BlockGroupsTemplate, BlockMenuName, BlockMenuTemplate, BlockNameTemplate, BlockSlotLabel, BlockSlotTemplate, BlockWordTemplate, ScriptPrecedence, ScriptTemplate } from './types'

export function word(text: string, laterWord: string | null = null): BlockWordTemplate {
  return {
    kind: 'word',
    word: text,
    laterWord
  }
}

export function menu(name: BlockMenuName, label: string | null = null): BlockMenuTemplate {
  return {
    kind: 'menu',
    name,
    label
  }
}

export function family(): BlockMenuTemplate {
  return menu('type')
}

const SLOT_LABELS: Record<BlockValueType, string> = {
  number: 'Number',
  text: 'Text',
  boolean: 'Condition',
  color: 'Color',
  image: 'Text',
  array: 'List',
  object: 'Value',
  any: 'Value'
}

export function slot(accepts: BlockValueType | BlockValueType[] = 'any', label?: BlockSlotLabel, laterLabel: string | null = null): BlockSlotTemplate {
  const types = Array.isArray(accepts) ? accepts : [accepts]

  return {
    kind: 'slot',
    accepts: types,
    label: label ?? (types.length === 1 ? SLOT_LABELS[types[0]] : 'Value'),
    laterLabel,
    loop: false,
    hasLocal: false,
    optional: false
  }
}

export function loop(accepts: BlockValueType | BlockValueType[] = 'any', label?: string): BlockSlotTemplate {
  return {
    ...slot(accepts, label),
    loop: true,
    hasLocal: true
  }
}

export function localSlot(accepts: BlockValueType | BlockValueType[] = 'any', label?: string): BlockSlotTemplate {
  return {
    ...slot(accepts, label),
    hasLocal: true
  }
}

export function optional(accepts: BlockValueType | BlockValueType[] = 'any', label?: string): BlockSlotTemplate {
  return {
    ...slot(accepts, label),
    optional: true
  }
}

export function nameField(label = 'Item name'): BlockNameTemplate {
  return {
    kind: 'name',
    label
  }
}

export function groups(): BlockGroupsTemplate {
  return {
    kind: 'groups'
  }
}

export function labelled(labels: Record<string, string>, values = Object.keys(labels)): BlockMenuOption[] {
  return values.map(function (value) {
    return {
      value,
      label: labels[value] ?? value
    }
  })
}

export function call(name: string, ...args: string[]) {
  return `${name}(${args.join(', ')})`
}

export function callBlock(args: string[], block: TableBlock) {
  return call(block.type, ...args)
}

export function infix(args: string[], operator: string) {
  return `(${args.join(` ${operator} `)})`
}

export function pairs(args: string[]) {
  return Array.from({ length: args.length / 2 }, (_, index) => [args[2 * index], args[2 * index + 1]])
}

export function toObject(args: string[]) {
  const fields = pairs(args).map((pair) => pair.join(': '))

  return `{ ${fields.join(', ')} }`
}

export const PRECEDENCE = {
  lowest: 0,
  ternary: 1,
  or: 2,
  and: 3,
  compare: 4,
  sum: 5,
  product: 6,
  power: 7,
  unary: 8,
  closed: 9
} as const

export function closed(text: string, slots?: ScriptPrecedence[]): ScriptTemplate {
  return {
    text,
    precedence: PRECEDENCE.closed,
    slots
  }
}

export function range(start: number, end: number) {
  return Array.from({ length: Math.max(0, end - start) }, (_, index) => start + index)
}

export function joinSlots(slots: number[], separator = ', ') {
  return slots.map((slot) => `$${slot}`).join(separator)
}

export function getObjectScript(start: number, count: number) {
  const fields = range(0, count).map((index) => `$${start + 2 * index}: $${start + 2 * index + 1}`)

  return `{ ${fields.join(', ')} }`
}
