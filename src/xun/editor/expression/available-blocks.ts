import { createBlock } from '~/xun/configuration/block-expression'
import { BLOCK_IDS, BLOCKS, getMenuOptions } from '~/xun/configuration/blocks'
import type { BlockId, BlockOptionMenuName, BlockOptions } from '~/xun/configuration/definitions/types'
import type { BlockExpressionScope, TableBlock, TableType, TableVariable } from '~/xun/configuration/types'

function getMenuNames(type: BlockId) {
  return Object.keys(BLOCKS[type].menus ?? {}) as BlockOptionMenuName[]
}

function getStartOptions(type: BlockId, tableType: TableType): BlockOptions {
  const options: BlockOptions = {}

  for (const name of getMenuNames(type)) {
    const initial = BLOCKS[type].menus?.[name]?.initial

    if (initial) {
      options[name] = initial(tableType)
    }
  }

  return options
}

export function createAvailableBlocks(scope: BlockExpressionScope, variables: TableVariable[], tableType: TableType, inList: boolean): TableBlock[] {
  const context = {
    variables,
    parameters: scope.parameters,
    tableType,
    table: scope.table
  }

  return BLOCK_IDS.filter((type) => BLOCKS[type].available?.({ scope, inList }) ?? true).flatMap((type) => {
    const start = getStartOptions(type, tableType)
    const block = createBlock(type, { ...start }, undefined, variables)
    const splitMenu = getMenuNames(type).find((name) => BLOCKS[type].menus?.[name]?.pieces)
    if (!splitMenu) return [block]

    return getMenuOptions(block, splitMenu, context).map((option) => createBlock(type, { ...start, [splitMenu]: option.value }, undefined, variables))
  })
}

export function createLocalBlocks(definers: TableBlock[], tableType: TableType): TableBlock[] {
  return definers.flatMap((definer) => {
    const name = definer.options.name

    return [createBlock('local', { local: definer.id, name }), createBlock('header_of', { ...getStartOptions('header_of', tableType), entity: definer.id, name })]
  })
}
