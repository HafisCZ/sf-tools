import { call, callBlock, closed, entries, family, infix, joinSlots, labelled, loop, menu, nameField, PRECEDENCE, range, slot, word } from './templates'
import type { ArrayBlockId, BlockDefinition } from './types'

const ARRAY_CHANGE: Omit<BlockDefinition, 'compile'> = {
  family: 'array_change',
  output: 'array',
  parts: [family(), slot('array')]
}

export const ARRAY_BLOCKS: Record<ArrayBlockId, BlockDefinition> = {
  array_of: {
    output: 'array',
    parts: [word('array'), entries()],
    entries: {
      parts: [slot('any', '#')],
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
    output: 'array',
    parts: [word('map'), slot('array'), nameField('item_name'), word('take'), loop('any', 'take')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  filter: {
    output: 'array',
    parts: [slot('array'), nameField('item_name'), word('where'), loop('boolean', 'keep_when')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  loop_index: {
    output: 'number',
    parts: [word('loop_index')],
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
    output: 'array',
    parts: [word('sort'), slot('array'), nameField('item_name'), word('by'), loop('number', 'by'), menu('order')],
    menus: {
      order: {
        options: function () {
          return labelled('sort', ['highest', 'lowest'])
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
    compile: callBlock
  },
  flatten: {
    ...ARRAY_CHANGE,
    compile: callBlock
  },
  array: {
    ...ARRAY_CHANGE,
    compile: callBlock
  },
  makearray: {
    output: 'array',
    parts: [slot(), slot('number', 'times')],
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return call('makearray', args[1], args[0])
    }
  },
  makesequence: {
    output: 'array',
    parts: [word('sequence'), slot('number', 'from'), word('to'), slot('number', 'to')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  at: {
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
    output: 'number',
    parts: [word('index_of'), slot(), word('in'), slot('array')],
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
    output: 'array',
    parts: [word('slice'), slot('number', 'from'), word('to'), slot('number', 'to'), word('of'), slot('array')],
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
