import { BLOCKS, getBlockCategory, getGroupCount, getGroupRange, isBlock } from '~/xun/configuration/blocks'
import { closed, PRECEDENCE, range } from '~/xun/configuration/definitions/templates'
import type { BlockId, ScriptPrecedence, ScriptTemplate } from '~/xun/configuration/definitions/types'
import { getSlotPart } from '~/xun/configuration/block-expression'
import type { BlockCategory, BlockExpression, BlockMenuOption, TableBlock, TableNode, TableVariable } from '~/xun/configuration/types'
import { capitalize, getBlockLabel, getLiteralLabel, getSlotValueNames } from './forms'

export type ScriptToken = {
  text: string
  category?: BlockCategory
  color?: string
}

export type SimpleValue = {
  label: string
  /**
   * Name a new column gets when it shows this value
   */
  columnName: string
  category: BlockCategory
}

const SIMPLE_VALUES: BlockId[] = ['header', 'this', 'change', 'item', 'index', 'row_index', 'table_variable', 'constant']

export function isSimpleValue(node: TableNode): node is TableBlock {
  return isBlock(node) && SIMPLE_VALUES.includes(node.type)
}

export function getSimpleValue(node: TableNode, variables: TableVariable[]): SimpleValue | undefined {
  if (!isSimpleValue(node)) return undefined

  const label = capitalize(getBlockLabel(node, variables, null))

  return {
    label,
    columnName: BLOCKS[node.type].alias ?? label,
    category: getBlockCategory(node.type)
  }
}

export function describeExpression(expression: BlockExpression, variables: TableVariable[], empty: string, formula: string) {
  if (expression.root === null) return empty

  return getSimpleValue(expression.root, variables)?.label ?? formula
}

function getTemplate(block: TableBlock, variables: TableVariable[], parameters: string[] | null, depth: number): ScriptTemplate {
  const definition = BLOCKS[block.type]

  if (definition.script) {
    return definition.script(block, {
      variables,
      parameters,
      depth,
      groups: getGroupCount(block, variables),
      groupStart: getGroupRange(block, 0, variables).start
    })
  }

  return closed(
    definition.compile(
      range(0, block.slots.length).map((slot) => `$${slot}`),
      block,
      { variables, depth }
    )
  )
}

export function getScriptTokens(node: TableNode, variables: TableVariable[], parameters: string[] | null, precedence: ScriptPrecedence = PRECEDENCE.lowest, depth = 0, valueNames?: BlockMenuOption[] | null): ScriptToken[] {
  if (node === null) {
    return []
  } else if (!isBlock(node)) {
    return [
      {
        text: node.kind === 'text' ? `'${node.value}'` : getLiteralLabel(node, valueNames),
        color: node.kind === 'color' ? String(node.value) : undefined
      }
    ]
  }

  const category = getBlockCategory(node.type)
  const template = getTemplate(node, variables, parameters, depth)

  const tokens = template.text.split(/([$%]\d+)/).flatMap((part): ScriptToken[] => {
    if (part === '') return []

    if (!/^[$%]\d+$/.test(part)) {
      return [{ text: part, category }]
    }

    const index = Number(part.slice(1))
    const child = node.slots[index] ?? null

    if (part.startsWith('%') && child !== null && !isBlock(child)) {
      return [{ text: String(Number(child.value) - 1) }]
    }

    const inner = getSlotPart(node, index, variables)?.loop ? depth + 1 : depth
    const written = getScriptTokens(child, variables, parameters, template.slots?.[index] ?? PRECEDENCE.lowest, inner, getSlotValueNames(node, index))

    return part.startsWith('%') ? [...written, { text: ' - 1', category }] : written
  })

  return template.precedence < precedence ? [{ text: '(', category }, ...tokens, { text: ')', category }] : tokens
}
