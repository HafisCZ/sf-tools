import { call, callBlock, entries, family, optional, slot, word } from './templates'
import type { BlockDefinition, TextBlockId } from './types'

const FORMATTER: Omit<BlockDefinition, 'compile'> = {
  family: 'formatter',
  output: 'text',
  parts: [family(), slot()]
}

const DECIMAL_FORMATTER: Omit<BlockDefinition, 'compile'> = {
  family: 'decimal_formatter',
  output: 'text',
  parts: [family(), slot('number'), slot('number', 'decimals')],
  form: {
    always: true
  }
}

const IMAGE: BlockDefinition = {
  family: 'image',
  output: 'text',
  parts: [family(), slot(['text', 'number']), optional('number', 'size')],
  compile: function (args, block) {
    return args[1] === 'undefined' ? call(block.type, args[0]) : call(block.type, args[0], args[1], args[1])
  }
}

export const TEXT_BLOCKS: Record<TextBlockId, BlockDefinition> = {
  concat: {
    output: 'text',
    parts: [word('concat'), entries()],
    entries: {
      parts: [slot(['text', 'number'], '#')],
      initial: 2,
      minimum: 1
    },
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  date: {
    ...FORMATTER,
    compile: callBlock
  },
  time: {
    ...FORMATTER,
    compile: callBlock
  },
  datetime: {
    ...FORMATTER,
    compile: callBlock
  },
  duration: {
    ...FORMATTER,
    compile: callBlock
  },
  weekday: {
    ...FORMATTER,
    compile: callBlock
  },
  nnumber: {
    ...FORMATTER,
    compile: callBlock
  },
  fnumber: {
    ...FORMATTER,
    compile: callBlock
  },
  small: {
    ...FORMATTER,
    compile: callBlock
  },
  stringify: {
    ...FORMATTER,
    compile: callBlock
  },
  sign: {
    ...FORMATTER,
    compile: callBlock
  },
  fixed: {
    ...DECIMAL_FORMATTER,
    compile: callBlock
  },
  enumber: {
    ...DECIMAL_FORMATTER,
    compile: callBlock
  },
  truncate_string: {
    output: 'text',
    parts: [word('truncate'), slot('number', 'letters'), word('letters_of'), slot('text')],
    form: {
      always: true,
      title: true,
      order: [1, 0]
    },
    compile: function (args) {
      return call('truncateString', args[1], args[0], "''")
    }
  },
  format: {
    output: 'text',
    parts: [word('format'), slot('text'), entries()],
    entries: {
      parts: [slot(['text', 'number'], 'value_number')],
      initial: 1,
      minimum: 1
    },
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  join: {
    output: 'text',
    parts: [word('join'), slot('array'), word('with'), slot('text', 'between')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  class_img: IMAGE,
  img: IMAGE
}
