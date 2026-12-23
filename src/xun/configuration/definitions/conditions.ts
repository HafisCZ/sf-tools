import type { BlockValueType } from '~/xun/configuration/types'
import { callBlock, family, groups, infix, joinSlots, loop, nameField, optional, pairs, PRECEDENCE, range, slot, word } from './templates'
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

function comparison(type: ComparisonBlockId, title: string, symbol?: string): BlockDefinition {
  return {
    title,
    symbol,
    family: 'comparison',
    output: 'boolean',
    parts: [slot('any', 'First'), family(), slot('any', 'Second')],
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

function logic(type: LogicBlockId, title: string): BlockDefinition {
  const operator = LOGIC[type]

  return {
    title,
    family: 'logic',
    output: 'boolean',
    parts: [groups()],
    group: {
      parts: [slot('boolean', String)],
      between: [family()],
      addLabel: 'Add condition',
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
  parts: [family(), word('in'), slot('array'), nameField(), word('where'), loop('boolean', 'Where')],
  form: {
    always: true
  }
}

export const CONDITION_BLOCKS: Record<ConditionBlockId, BlockDefinition> = {
  equal: comparison('equal', 'Equal', '='),
  not_equal: comparison('not_equal', 'Not equal', '≠'),
  greater: comparison('greater', 'Greater than', '>'),
  greater_equal: comparison('greater_equal', 'Greater or equal', '≥'),
  lower: comparison('lower', 'Less than', '<'),
  lower_equal: comparison('lower_equal', 'Less or equal', '≤'),
  like: comparison('like', 'Matches'),
  and: logic('and', 'And'),
  or: logic('or', 'Or'),
  not: {
    title: 'Not',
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
    title: 'Includes',
    compile: callBlock
  },
  excludes: {
    ...INCLUSION,
    title: 'Excludes',
    compile: callBlock
  },
  some: {
    ...QUANTIFIER,
    title: 'Some',
    compile: callBlock
  },
  all: {
    ...QUANTIFIER,
    title: 'Every',
    compile: callBlock
  },
  presence: {
    title: 'Exists',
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
    title: 'If',
    output: function (block, context) {
      const results = block.slots.filter((node, index) => node !== null && (index % 2 === 1 || index === block.slots.length - 1))
      const types = new Set<BlockValueType>(results.map((node) => context.getType(node, context.variables)))

      return types.size === 1 ? [...types][0] : 'any'
    },
    parts: [groups(), word('otherwise'), optional('any', 'Otherwise')],
    group: {
      parts: [word('when', 'or when'), slot('boolean', 'When', 'Or when'), word('then'), slot('any', 'Then')],
      addLabel: 'Add condition',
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
