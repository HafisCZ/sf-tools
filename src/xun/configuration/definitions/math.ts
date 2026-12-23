import { callBlock, family, infix, nameField, loop, PRECEDENCE, slot, word } from './templates'
import type { ArithmeticBlockId, BlockDefinition, MathBlockId, ScriptOperator, TimeUnitBlockId } from './types'

const OPERATORS: Record<ArithmeticBlockId, ScriptOperator> = {
  add: {
    symbol: '+',
    precedence: PRECEDENCE.sum,
    inner: PRECEDENCE.product
  },
  subtract: {
    symbol: '-',
    precedence: PRECEDENCE.sum,
    inner: PRECEDENCE.product
  },
  multiply: {
    symbol: '*',
    precedence: PRECEDENCE.product,
    inner: PRECEDENCE.power
  },
  divide: {
    symbol: '/',
    precedence: PRECEDENCE.product,
    inner: PRECEDENCE.power
  },
  divide_integer: {
    symbol: '//',
    precedence: PRECEDENCE.product,
    inner: PRECEDENCE.power
  },
  modulo: {
    symbol: '%',
    precedence: PRECEDENCE.product,
    inner: PRECEDENCE.power
  },
  power: {
    symbol: '^',
    precedence: PRECEDENCE.power,
    inner: PRECEDENCE.unary
  }
}

function arithmetic(type: ArithmeticBlockId, title: string, symbol?: string): BlockDefinition {
  const operator = OPERATORS[type]

  return {
    title,
    symbol,
    family: 'arithmetic',
    output: 'number',
    parts: [slot('number', 'First'), family(), slot('number', 'Second')],
    compile: function (args) {
      return infix(args, operator.symbol)
    },
    script: function () {
      return {
        text: `$0 ${operator.symbol} $1`,
        precedence: operator.precedence,
        slots: [operator.precedence, operator.inner]
      }
    }
  }
}

const CONVERSION: Omit<BlockDefinition, 'compile'> = {
  family: 'conversion',
  output: 'number',
  parts: [family(), slot('number')]
}

const AGGREGATE: Omit<BlockDefinition, 'compile'> = {
  family: 'aggregate',
  output: 'number',
  parts: [family(), word('of'), slot('array')]
}

const COST: Omit<BlockDefinition, 'compile'> = {
  family: 'cost',
  output: 'number',
  parts: [family(), slot('number')]
}

const MILLISECONDS: Record<TimeUnitBlockId, number> = {
  seconds: 1000,
  minutes: 60000,
  hours: 3600000,
  days: 86400000,
  weeks: 604800000
}

function timeUnit(type: TimeUnitBlockId, title: string): BlockDefinition {
  return {
    title,
    family: 'time_unit',
    output: 'number',
    parts: [slot('number'), family()],
    compile: function (args) {
      return infix([args[0], String(MILLISECONDS[type])], '*')
    },
    script: function () {
      return {
        text: `$0 * @${type.slice(0, -1)}`,
        precedence: PRECEDENCE.product,
        slots: [PRECEDENCE.product]
      }
    }
  }
}

export const MATH_BLOCKS: Record<MathBlockId, BlockDefinition> = {
  add: arithmetic('add', 'Add', '+'),
  subtract: arithmetic('subtract', 'Subtract', '−'),
  multiply: arithmetic('multiply', 'Multiply', '×'),
  divide: arithmetic('divide', 'Divide', '÷'),
  divide_integer: arithmetic('divide_integer', 'Integer divide'),
  modulo: arithmetic('modulo', 'Modulo'),
  power: arithmetic('power', 'Power'),
  round: {
    ...CONVERSION,
    title: 'Round',
    compile: callBlock
  },
  ceil: {
    ...CONVERSION,
    title: 'Ceil',
    compile: callBlock
  },
  floor: {
    ...CONVERSION,
    title: 'Floor',
    compile: callBlock
  },
  trunc: {
    ...CONVERSION,
    title: 'Trunc',
    compile: callBlock
  },
  abs: {
    ...CONVERSION,
    title: 'Abs',
    compile: callBlock
  },
  negate: {
    ...CONVERSION,
    title: 'Negate',
    compile: function (args) {
      return `(0 - ${args[0]})`
    },
    script: function () {
      return {
        text: '0 - $0',
        precedence: PRECEDENCE.sum,
        slots: [PRECEDENCE.product]
      }
    }
  },
  sqrt: {
    ...CONVERSION,
    title: 'Sqrt',
    compile: callBlock
  },
  exp: {
    ...CONVERSION,
    title: 'Exp',
    compile: callBlock
  },
  get_day: {
    ...CONVERSION,
    title: 'Weekday number',
    compile: callBlock
  },
  number: {
    title: 'Number',
    output: 'number',
    parts: [word('number'), slot()],
    form: {
      title: true
    },
    compile: callBlock
  },
  range: {
    title: 'Lerp',
    output: 'number',
    parts: [slot('number', 'From'), slot('number', 'To'), slot('number', 'Share')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  each: {
    title: 'Sum by',
    output: 'number',
    parts: [slot('array'), nameField(), loop('number', 'Add')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  decimals: {
    title: 'Round to',
    output: 'number',
    parts: [word('round'), slot('number'), word('to'), slot('number', 'Decimals'), word('decimals')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  average: {
    ...AGGREGATE,
    title: 'Average',
    compile: callBlock
  },
  sum: {
    ...AGGREGATE,
    title: 'Sum',
    compile: callBlock
  },
  min: {
    ...AGGREGATE,
    title: 'Min',
    compile: callBlock
  },
  max: {
    ...AGGREGATE,
    title: 'Max',
    compile: callBlock
  },
  len: {
    ...AGGREGATE,
    title: 'Length',
    compile: callBlock
  },
  clamp: {
    title: 'Clamp',
    output: 'number',
    parts: [word('clamp'), slot('number'), word('between'), slot('number', 'At least'), word('and'), slot('number', 'At most')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  difference: {
    title: 'Difference',
    output: 'number',
    parts: [word('difference'), slot('number')],
    form: {
      title: true
    },
    compile: callBlock
  },
  seconds: timeUnit('seconds', 'Seconds'),
  minutes: timeUnit('minutes', 'Minutes'),
  hours: timeUnit('hours', 'Hours'),
  days: timeUnit('days', 'Days'),
  weeks: timeUnit('weeks', 'Weeks'),
  random: {
    output: 'number',
    parts: [word('random')],
    compile: callBlock
  },
  statcost: {
    ...COST,
    title: 'Attribute cost',
    compile: callBlock
  },
  statsum: {
    ...COST,
    title: 'Total attribute cost',
    compile: callBlock
  },
  expneeded: {
    ...COST,
    title: 'Experience needed',
    compile: callBlock
  }
}
