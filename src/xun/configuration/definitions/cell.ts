import { PRECEDENCE, word } from './templates'
import type { BlockDefinition, CellBlockId } from './types'

export const CELL_BLOCKS: Record<CellBlockId, BlockDefinition> = {
  this: {
    output: 'any',
    parts: [word('this value')],
    available: function (place) {
      return place.scope.value
    },
    reads: 'cell',
    compile: function (_, _block, context) {
      return `${'.'.repeat(context.depth)}this`
    }
  },
  change: {
    output: 'number',
    parts: [word('change')],
    available: function (place) {
      return place.scope.change
    },
    reads: 'cell',
    compile: function () {
      return 'change'
    }
  },
  item: {
    output: 'any',
    parts: [word('repeat item')],
    available: function (place) {
      return place.scope.repeat
    },
    reads: 'cell',
    compile: function () {
      return 'item'
    }
  },
  index: {
    output: 'number',
    parts: [word('repeat number')],
    available: function (place) {
      return place.scope.repeat
    },
    reads: 'cell',
    compile: function () {
      return '(index + 1)'
    },
    script: function () {
      return {
        text: 'index + 1',
        precedence: PRECEDENCE.sum
      }
    }
  },
  row_index: {
    alias: '#',
    output: 'number',
    parts: [word('row number')],
    available: function (place) {
      return place.scope.row || place.scope.parameters !== null
    },
    compile: function () {
      return '(row_index + 1)'
    },
    script: function () {
      return {
        text: 'row_index + 1',
        precedence: PRECEDENCE.sum
      }
    }
  }
}
