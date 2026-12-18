import { BLOCKS, getBlockCategory, getGroupCount, getGroupRange, isBlock } from '~/xun/configuration/blocks'
import { closed, PRECEDENCE, range } from '~/xun/configuration/definitions/templates'
import type { ScriptPrecedence, ScriptTemplate } from '~/xun/configuration/definitions/types'
import { getSlotPart } from '~/xun/configuration/block-expression'
import type { BlockCategory, BlockOption, TableBlock, TableNode, TableVariable } from '~/xun/configuration/types'
import { getLiteralLabel, getSlotNames } from './forms'

export type ScriptToken = {
  text: string
  category?: BlockCategory
  color?: string
}

function getTemplate(block: TableBlock, variables: TableVariable[], parameters: string[] | null, depth: number): ScriptTemplate {
  const definition = BLOCKS[block.type]

  if (definition.script) {
    return definition.script(block, {
      variables,
      parameters,
      depth,
      groups: getGroupCount(block, variables),
      entriesStart: getGroupRange(block, 0, variables).start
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

export function getScriptTokens(node: TableNode, variables: TableVariable[], parameters: string[] | null, precedence: ScriptPrecedence = PRECEDENCE.lowest, depth = 0, names?: BlockOption[] | null): ScriptToken[] {
  if (node === null) {
    return []
  } else if (!isBlock(node)) {
    return [
      {
        text: node.kind === 'text' ? `'${node.value}'` : getLiteralLabel(node, names),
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
    const written = getScriptTokens(child, variables, parameters, template.slots?.[index] ?? PRECEDENCE.lowest, inner, getSlotNames(node, index))

    return part.startsWith('%') ? [...written, { text: ' - 1', category }] : written
  })

  return template.precedence < precedence ? [{ text: '(', category }, ...tokens, { text: ')', category }] : tokens
}
