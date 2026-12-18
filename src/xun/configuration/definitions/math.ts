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

function arithmetic(type: ArithmeticBlockId): BlockDefinition {
  const operator = OPERATORS[type]

  return {
    family: 'arithmetic',
    output: 'number',
    parts: [slot('number', 'first'), family(), slot('number', 'second')],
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

function timeUnit(type: TimeUnitBlockId): BlockDefinition {
  return {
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
  add: arithmetic('add'),
  subtract: arithmetic('subtract'),
  multiply: arithmetic('multiply'),
  divide: arithmetic('divide'),
  divide_integer: arithmetic('divide_integer'),
  modulo: arithmetic('modulo'),
  power: arithmetic('power'),
  round: {
    ...CONVERSION,
    compile: callBlock
  },
  ceil: {
    ...CONVERSION,
    compile: callBlock
  },
  floor: {
    ...CONVERSION,
    compile: callBlock
  },
  trunc: {
    ...CONVERSION,
    compile: callBlock
  },
  abs: {
    ...CONVERSION,
    compile: callBlock
  },
  negate: {
    ...CONVERSION,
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
    compile: callBlock
  },
  exp: {
    ...CONVERSION,
    compile: callBlock
  },
  get_day: {
    ...CONVERSION,
    compile: callBlock
  },
  number: {
    output: 'number',
    parts: [word('number'), slot()],
    form: {
      title: true
    },
    compile: callBlock
  },
  range: {
    output: 'number',
    parts: [slot('number', 'from'), slot('number', 'to'), slot('number', 'share')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  each: {
    output: 'number',
    parts: [slot('array'), nameField('item_name'), loop('number', 'add')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  decimals: {
    output: 'number',
    parts: [word('round'), slot('number'), word('to'), slot('number', 'decimals'), word('decimals')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  average: {
    ...AGGREGATE,
    compile: callBlock
  },
  sum: {
    ...AGGREGATE,
    compile: callBlock
  },
  min: {
    ...AGGREGATE,
    compile: callBlock
  },
  max: {
    ...AGGREGATE,
    compile: callBlock
  },
  len: {
    ...AGGREGATE,
    compile: callBlock
  },
  clamp: {
    output: 'number',
    parts: [word('clamp'), slot('number'), word('between'), slot('number', 'minimum'), word('and'), slot('number', 'maximum')],
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  },
  difference: {
    output: 'number',
    parts: [word('difference'), slot('number')],
    form: {
      title: true
    },
    compile: callBlock
  },
  seconds: timeUnit('seconds'),
  minutes: timeUnit('minutes'),
  hours: timeUnit('hours'),
  days: timeUnit('days'),
  weeks: timeUnit('weeks'),
  random: {
    output: 'number',
    parts: [word('random')],
    compile: callBlock
  },
  statcost: {
    ...COST,
    compile: callBlock
  },
  statsum: {
    ...COST,
    compile: callBlock
  },
  expneeded: {
    ...COST,
    compile: callBlock
  }
}
