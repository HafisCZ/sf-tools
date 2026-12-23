import { call, callBlock, closed, getObjectScript, groups, PRECEDENCE, slot, toObject, word } from './templates'
import type { BlockDefinition, OtherBlockId } from './types'

export const OTHER_BLOCKS: Record<OtherBlockId, BlockDefinition> = {
  now: {
    output: 'number',
    parts: [word('now')],
    compile: callBlock
  },
  property: {
    title: 'Property',
    output: 'any',
    parts: [slot(['text', 'number'], 'Name'), word('of'), slot('object', 'Of')],
    form: {
      title: true
    },
    compile: function (args) {
      return `(${args[1]})[${args[0]}]`
    },
    script: function () {
      return closed('$1[$0]', [PRECEDENCE.lowest, PRECEDENCE.closed])
    }
  },
  object: {
    title: 'Object',
    output: 'object',
    parts: [word('object'), groups()],
    group: {
      parts: [slot(['text', 'number'], 'Name'), slot()],
      addLabel: 'Add value',
      initial: 1,
      minimum: 1
    },
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return toObject(args)
    },
    script: function (_, context) {
      return closed(getObjectScript(0, context.groups))
    }
  },
  tracker: {
    title: 'Tracker',
    output: 'number',
    parts: [word('tracker'), slot('text', 'Name')],
    form: {
      title: true
    },
    compile: function (args) {
      return call('tracker', args[0].replace(/^'(.*)'$/, '$1'))
    }
  },
  log: {
    title: 'Log',
    output: 'any',
    parts: [word('log'), slot()],
    form: {
      title: true
    },
    compile: callBlock
  }
}
