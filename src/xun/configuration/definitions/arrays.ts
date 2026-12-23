import { call, callBlock, closed, family, groups, infix, joinSlots, labelled, loop, menu, nameField, PRECEDENCE, range, slot, word } from './templates'
import type { ArrayBlockId, BlockDefinition } from './types'

const ARRAY_CHANGE: Omit<BlockDefinition, 'compile'> = {
  family: 'array_change',
  output: 'array',
  parts: [family(), slot('array')]
}

export const ARRAY_BLOCKS: Record<ArrayBlockId, BlockDefinition> = {
  array_of: {
    title: 'List',
    output: 'array',
    parts: [word('list'), groups()],
    group: {
      parts: [slot('any', String)],
      addLabel: 'Add entry',
      initial: 2,
      minimum: 1
    },
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return `[${args.join(', ')}]`
    },
    script: function (block) {
      return closed(`[ ${joinSlots(range(0, block.slots.length))} ]`)
    }
  },
  map: {
    title: 'Map',
    output: 'array',
    parts: [word('map'), slot('array'), nameField(), word('take'), loop('any', 'Take')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  filter: {
    title: 'Filter',
    output: 'array',
    parts: [slot('array'), nameField(), word('where'), loop('boolean', 'Keep when')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  loop_index: {
    output: 'number',
    parts: [word('index')],
    available: function (place) {
      return place.inList
    },
    reads: 'loop',
    compile: function () {
      return '(loop_index + 1)'
    },
    script: function () {
      return {
        text: 'loop_index + 1',
        precedence: PRECEDENCE.sum
      }
    }
  },
  sort: {
    title: 'Sort',
    output: 'array',
    parts: [word('sort'), slot('array'), nameField(), word('by'), loop('number', 'By'), menu('order', 'Order')],
    menus: {
      order: {
        options: function () {
          return labelled({
            highest: 'highest first',
            lowest: 'lowest first'
          })
        }
      }
    },
    form: {
      always: true,
      title: true
    },
    compile: function (args, block) {
      return call('sort', args[0], block.options.order === 'lowest' ? `(0 - ${args[1]})` : args[1])
    },
    script: function (block) {
      return block.options.order === 'lowest' ? closed('sort($0, 0 - $1)', [PRECEDENCE.lowest, PRECEDENCE.product]) : closed('sort($0, $1)')
    }
  },
  distinct: {
    ...ARRAY_CHANGE,
    title: 'Unique',
    compile: callBlock
  },
  flatten: {
    ...ARRAY_CHANGE,
    title: 'Flatten',
    compile: callBlock
  },
  array: {
    ...ARRAY_CHANGE,
    title: 'To list',
    compile: callBlock
  },
  makearray: {
    title: 'Repeat',
    output: 'array',
    parts: [slot(), slot('number', 'Times')],
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return call('makearray', args[1], args[0])
    }
  },
  makesequence: {
    title: 'Sequence',
    output: 'array',
    parts: [word('sequence'), slot('number', 'From'), word('to'), slot('number', 'To')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  at: {
    title: 'At',
    output: 'any',
    parts: [word('at'), slot('number'), word('of'), slot('array')],
    form: {
      title: true
    },
    compile: function (args) {
      return call('at', args[1], infix([args[0], '1'], '-'))
    },
    script: function () {
      return closed('$1[%0]', [PRECEDENCE.sum, PRECEDENCE.closed])
    }
  },
  indexof: {
    title: 'Index of',
    output: 'number',
    parts: [word('index of'), slot(), word('in'), slot('array')],
    form: {
      title: true
    },
    compile: function (args) {
      return `(${call('indexof', args[1], args[0])} + 1)`
    },
    script: function () {
      return {
        text: 'indexof($1, $0) + 1',
        precedence: PRECEDENCE.sum
      }
    }
  },
  slice: {
    title: 'Slice',
    output: 'array',
    parts: [word('slice'), slot('number', 'From'), word('to'), slot('number', 'To'), word('of'), slot('array')],
    form: {
      always: true,
      title: true,
      order: [2, 0, 1]
    },
    compile: function (args) {
      return call('slice', args[2], infix([args[0], '1'], '-'), args[1])
    },
    script: function () {
      return closed('slice($2, %0, $1)', [PRECEDENCE.sum])
    }
  }
}
