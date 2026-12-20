import { globalLocalize } from '@utils/localization'
import type { BlockOption, BlockValueType, TableBlock } from '~/xun/configuration/types'
import type { BlockEntriesPart, BlockId, BlockMenuName, BlockMenuPart, BlockNamePart, BlockSlotPart, BlockWordPart, ScriptPrecedence, ScriptTemplate } from './types'

export function word(key: string, next: string | null = null): BlockWordPart {
  return {
    kind: 'word',
    word: key,
    next
  }
}

export function menu(name: BlockMenuName): BlockMenuPart {
  return {
    kind: 'menu',
    name
  }
}

export function family(): BlockMenuPart {
  return menu('type')
}

const SLOT_LABELS: Record<BlockValueType, string> = {
  number: 'number',
  text: 'text',
  boolean: 'condition',
  color: 'color',
  image: 'text',
  array: 'array',
  object: 'value',
  any: 'value'
}

export function slot(accepts: BlockValueType | BlockValueType[] = 'any', label?: string, next: string | null = null): BlockSlotPart {
  const types = Array.isArray(accepts) ? accepts : [accepts]

  return {
    kind: 'slot',
    accepts: types,
    label: label ?? (types.length === 1 ? SLOT_LABELS[types[0]] : 'value'),
    next,
    text: null,
    loop: false,
    named: false,
    optional: false
  }
}

export function loop(accepts: BlockValueType | BlockValueType[] = 'any', label?: string): BlockSlotPart {
  return {
    ...slot(accepts, label),
    loop: true,
    named: true
  }
}

export function named(accepts: BlockValueType | BlockValueType[] = 'any', label?: string): BlockSlotPart {
  return {
    ...slot(accepts, label),
    named: true
  }
}

export function optional(accepts: BlockValueType | BlockValueType[] = 'any', label?: string): BlockSlotPart {
  return {
    ...slot(accepts, label),
    optional: true
  }
}

export function nameField(label: string): BlockNamePart {
  return {
    kind: 'name',
    label
  }
}

export function entries(): BlockEntriesPart {
  return {
    kind: 'entries'
  }
}

export function labelled(type: BlockId, values: string[]): BlockOption[] {
  return values.map(function (value) {
    return {
      value,
      label: globalLocalize(`tables.blocks.${type}.options.${value}`)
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
