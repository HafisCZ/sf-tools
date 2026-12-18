import type { BlockValueType } from '~/xun/configuration/types'
import { callBlock, entries, family, infix, joinSlots, loop, nameField, optional, pairs, PRECEDENCE, range, slot, word } from './templates'
import type { BlockDefinition, BranchBlockId, ComparisonBlockId, ConditionBlockId, LogicBlockId, ScriptOperator } from './types'

const COMPARISONS: Record<ComparisonBlockId, string> = {
  equal: '==',
  not_equal: '!=',
  greater: '>',
  greater_equal: '>=',
  lower: '<',
  lower_equal: '<=',
  like: '~'
}

function comparison(type: ComparisonBlockId): BlockDefinition {
  return {
    family: 'comparison',
    output: 'boolean',
    parts: [slot('any', 'first'), family(), slot('any', 'second')],
    compile: function (args) {
      return infix(args, COMPARISONS[type])
    },
    script: function () {
      return {
        text: `$0 ${COMPARISONS[type]} $1`,
        precedence: PRECEDENCE.compare,
        slots: [PRECEDENCE.sum, PRECEDENCE.sum]
      }
    }
  }
}

const LOGIC: Record<LogicBlockId, ScriptOperator> = {
  and: {
    symbol: '&&',
    precedence: PRECEDENCE.and,
    inner: PRECEDENCE.compare
  },
  or: {
    symbol: '||',
    precedence: PRECEDENCE.or,
    inner: PRECEDENCE.and
  }
}

function logic(type: LogicBlockId): BlockDefinition {
  const operator = LOGIC[type]

  return {
    family: 'logic',
    output: 'boolean',
    parts: [entries()],
    entries: {
      parts: [slot('boolean', '#')],
      between: [family()],
      initial: 2,
      minimum: 2
    },
    compile: function (args) {
      return infix(args, operator.symbol)
    },
    script: function (block) {
      const slots = range(0, block.slots.length)

      return {
        text: joinSlots(slots, ` ${operator.symbol} `),
        precedence: operator.precedence,
        slots: slots.map(() => operator.inner)
      }
    }
  }
}

const INCLUSION: Omit<BlockDefinition, 'compile'> = {
  family: 'inclusion',
  output: 'boolean',
  parts: [slot('array'), family(), slot()]
}

const QUANTIFIER: Omit<BlockDefinition, 'compile'> = {
  family: 'quantifier',
  output: 'boolean',
  parts: [family(), word('in'), slot('array'), nameField('item_name'), word('where'), loop('boolean', 'where')],
  form: {
    always: true
  }
}

export const CONDITION_BLOCKS: Record<ConditionBlockId, BlockDefinition> = {
  equal: comparison('equal'),
  not_equal: comparison('not_equal'),
  greater: comparison('greater'),
  greater_equal: comparison('greater_equal'),
  lower: comparison('lower'),
  lower_equal: comparison('lower_equal'),
  like: comparison('like'),
  and: logic('and'),
  or: logic('or'),
  not: {
    output: 'boolean',
    parts: [word('not'), slot('boolean')],
    form: {
      title: true
    },
    compile: function (args) {
      return `(!${args[0]})`
    },
    script: function () {
      return {
        text: '!$0',
        precedence: PRECEDENCE.unary,
        slots: [PRECEDENCE.unary]
      }
    }
  },
  includes: {
    ...INCLUSION,
    compile: callBlock
  },
  excludes: {
    ...INCLUSION,
    compile: callBlock
  },
  some: {
    ...QUANTIFIER,
    compile: callBlock
  },
  all: {
    ...QUANTIFIER,
    compile: callBlock
  },
  presence: {
    output: 'boolean',
    parts: [slot(), word('exists')],
    form: {
      title: true
    },
    compile: callBlock
  }
}

export const BRANCH_BLOCKS: Record<BranchBlockId, BlockDefinition> = {
  if: {
    output: function (block, context) {
      const results = block.slots.filter((node, index) => node !== null && (index % 2 === 1 || index === block.slots.length - 1))
      const types = new Set<BlockValueType>(results.map((node) => context.getType(node, context.variables)))

      return types.size === 1 ? [...types][0] : 'any'
    },
    parts: [entries(), word('otherwise'), optional('any', 'otherwise')],
    entries: {
      parts: [word('when', 'or_when'), slot('boolean', 'when', 'or_when'), word('then'), slot('any', 'then')],
      initial: 1,
      minimum: 1
    },
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return pairs(args.slice(0, -1)).reduceRight((rest, pair) => `(${pair[0]} ? ${pair[1]} : ${rest})`, args[args.length - 1])
    },
    script: function (block, context) {
      const count = block.slots.length

      return {
        text: `${range(0, context.groups)
          .map((group) => `$${2 * group} ? $${2 * group + 1} : `)
          .join('')}$${count - 1}`,
        precedence: PRECEDENCE.ternary,
        slots: range(0, count).map((index) => (index === count - 1 ? PRECEDENCE.ternary : PRECEDENCE.or))
      }
    }
  }
}
