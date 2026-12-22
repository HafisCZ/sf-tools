import type { BlockCategory } from '~/xun/configuration/types'
import { ARRAY_BLOCKS } from './arrays'
import { CELL_BLOCKS } from './cell'
import { COLOR_BLOCKS } from './colors'
import { BRANCH_BLOCKS, CONDITION_BLOCKS } from './conditions'
import { DATA_BLOCKS } from './data'
import { MATH_BLOCKS } from './math'
import { OTHER_BLOCKS } from './other'
import { TEXT_BLOCKS } from './text'
import type { BlockCategoryDefinition } from './types'
import { LOCAL_BLOCKS, VARIABLE_BLOCKS } from './variables'

export const CATEGORIES = [
  {
    id: 'literal',
    color: null,
    blocks: {}
  },
  {
    id: 'local',
    color: '#f0a54a',
    blocks: LOCAL_BLOCKS
  },
  {
    id: 'data',
    color: '#c78ad6',
    blocks: DATA_BLOCKS
  },
  {
    id: 'cell',
    color: '#7fb2e5',
    blocks: CELL_BLOCKS
  },
  {
    id: 'variable',
    color: '#f0a54a',
    blocks: VARIABLE_BLOCKS
  },
  {
    id: 'math',
    color: '#6fbf8b',
    blocks: MATH_BLOCKS
  },
  {
    id: 'condition',
    color: '#6ea8f0',
    blocks: CONDITION_BLOCKS
  },
  {
    id: 'branch',
    color: '#b4bac4',
    blocks: BRANCH_BLOCKS
  },
  {
    id: 'text',
    color: '#4fc0c0',
    blocks: TEXT_BLOCKS
  },
  {
    id: 'color',
    color: '#ee7f9c',
    blocks: COLOR_BLOCKS
  },
  {
    id: 'array',
    color: '#9a93ee',
    blocks: ARRAY_BLOCKS
  },
  {
    id: 'other',
    color: '#a8a8a8',
    blocks: OTHER_BLOCKS
  }
] as const satisfies readonly BlockCategoryDefinition[]

type KeysOf<TRecord> = TRecord extends unknown ? keyof TRecord : never

export type CategorizedBlockId = KeysOf<(typeof CATEGORIES)[number]['blocks']>

export function mixCategoryColor(id: BlockCategory, amount: number, base: 'surface' | 'white') {
  const color = CATEGORIES.find((category) => category.id === id)?.color ?? 'transparent'

  return `color-mix(in srgb, ${color} ${amount}%, var(--color-${base}))`
}

export function getCategoryColor(id: BlockCategory) {
  return CATEGORIES.find((category) => category.id === id)?.color ?? undefined
}

export function getWordColor(id: BlockCategory) {
  return mixCategoryColor(id, 65, 'white')
}
