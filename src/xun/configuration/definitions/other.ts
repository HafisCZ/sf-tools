import { call, callBlock, closed, entries, getObjectScript, PRECEDENCE, slot, toObject, word } from './templates'
import type { BlockDefinition, OtherBlockId } from './types'

export const OTHER_BLOCKS: Record<OtherBlockId, BlockDefinition> = {
  now: {
    output: 'number',
    parts: [word('now')],
    compile: callBlock
  },
  property: {
    output: 'any',
    parts: [slot(['text', 'number'], 'name'), word('of'), slot('object', 'of')],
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
    output: 'object',
    parts: [word('object'), entries()],
    entries: {
      parts: [slot(['text', 'number'], 'name'), slot()],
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
    output: 'number',
    parts: [word('tracker'), slot('text', 'name')],
    form: {
      title: true
    },
    compile: function (args) {
      return call('tracker', args[0].replace(/^'(.*)'$/, '$1'))
    }
  },
  log: {
    output: 'any',
    parts: [word('log'), slot()],
    form: {
      title: true
    },
    compile: callBlock
  }
}
