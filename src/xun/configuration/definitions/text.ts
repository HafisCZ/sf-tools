import { call, callBlock, family, groups, optional, slot, word } from './templates'
import type { BlockDefinition, TextBlockId } from './types'

const FORMATTER: Omit<BlockDefinition, 'compile'> = {
  family: 'formatter',
  output: 'text',
  parts: [family(), slot()]
}

const DECIMAL_FORMATTER: Omit<BlockDefinition, 'compile'> = {
  family: 'decimal_formatter',
  output: 'text',
  parts: [family(), slot('number'), slot('number', 'Decimals')],
  form: {
    always: true
  }
}

const IMAGE: BlockDefinition = {
  family: 'image',
  output: 'text',
  parts: [family(), slot(['text', 'number']), optional('number', 'Size')],
  compile: function (args, block) {
    return args[1] === 'undefined' ? call(block.type, args[0]) : call(block.type, args[0], args[1], args[1])
  }
}

export const TEXT_BLOCKS: Record<TextBlockId, BlockDefinition> = {
  concat: {
    title: 'Concat',
    output: 'text',
    parts: [word('concat'), groups()],
    group: {
      parts: [slot(['text', 'number'], String)],
      addLabel: 'Add text',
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
    title: 'Date',
    compile: callBlock
  },
  time: {
    ...FORMATTER,
    title: 'Time',
    compile: callBlock
  },
  datetime: {
    ...FORMATTER,
    title: 'Date and time',
    compile: callBlock
  },
  duration: {
    ...FORMATTER,
    title: 'Duration',
    compile: callBlock
  },
  weekday: {
    ...FORMATTER,
    title: 'Weekday',
    compile: callBlock
  },
  nnumber: {
    ...FORMATTER,
    title: 'Short number',
    compile: callBlock
  },
  fnumber: {
    ...FORMATTER,
    title: 'Spaced number',
    compile: callBlock
  },
  small: {
    ...FORMATTER,
    title: 'Small text',
    compile: callBlock
  },
  stringify: {
    ...FORMATTER,
    title: 'Text',
    compile: callBlock
  },
  sign: {
    ...FORMATTER,
    title: 'Sign',
    compile: callBlock
  },
  fixed: {
    ...DECIMAL_FORMATTER,
    title: 'Fixed',
    compile: callBlock
  },
  enumber: {
    ...DECIMAL_FORMATTER,
    title: 'Exponential',
    compile: callBlock
  },
  truncate_string: {
    title: 'Truncate',
    output: 'text',
    parts: [word('truncate'), slot('number', 'Letters'), word('letters of'), slot('text')],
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
    title: 'Format',
    output: 'text',
    parts: [word('format'), slot('text'), groups()],
    group: {
      parts: [slot(['text', 'number'], (number) => `Value ${number}`)],
      addLabel: 'Add value',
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
    title: 'Join',
    output: 'text',
    parts: [word('join'), slot('array'), word('with'), slot('text', 'Between')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  class_img: {
    ...IMAGE,
    title: 'Class image'
  },
  img: {
    ...IMAGE,
    title: 'Image'
  }
}
