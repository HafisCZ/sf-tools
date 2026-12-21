import { getCSSColor } from '@utils/colors'
import { Constants } from '~/script/constants'
import { call, callBlock, closed, entries, family, getObjectScript, menu, slot, toObject, word } from './templates'
import type { BlockDefinition, ColorBlockId } from './types'

const COLOR_MODEL: Omit<BlockDefinition, 'parts' | 'compile'> = {
  family: 'color_model',
  output: 'color',
  form: {
    always: true
  }
}

export const COLOR_BLOCKS: Record<ColorBlockId, BlockDefinition> = {
  constant: {
    output: 'color',
    parts: [menu('constant')],
    menus: {
      constant: {
        options: function () {
          return Array.from(Constants.DEFAULT_CONSTANTS_VALUES)
            .filter((entry) => typeof entry[1] === 'string' && entry[1] !== '')
            .map((entry) => {
              const name = entry[0].slice(1)

              return {
                value: name,
                label: name,
                color: getCSSColor(entry[1])
              }
            })
        },
        pieces: true
      }
    },
    compile: function (_, block) {
      return `@${block.options.constant}`
    }
  },
  gradient: {
    output: 'color',
    parts: [word('gradient'), slot('number', 'value'), entries()],
    entries: {
      parts: [slot('number', 'at'), slot('color')],
      initial: 2,
      minimum: 2
    },
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return call('gradient', toObject(args.slice(1)), args[0])
    },
    script: function (_, context) {
      return closed(`gradient(${getObjectScript(context.entriesStart, context.groups)}, $0)`)
    }
  },
  rgb: {
    ...COLOR_MODEL,
    parts: [family(), slot('number', 'red'), slot('number', 'green'), slot('number', 'blue')],
    compile: callBlock
  },
  rgba: {
    ...COLOR_MODEL,
    parts: [family(), slot('number', 'red'), slot('number', 'green'), slot('number', 'blue'), slot('number', 'opacity')],
    compile: callBlock
  },
  hsl: {
    ...COLOR_MODEL,
    parts: [family(), slot('number', 'hue'), slot('number', 'saturation'), slot('number', 'lightness')],
    compile: callBlock
  },
  dualcolor: {
    output: 'color',
    parts: [slot('color'), word('up_to'), slot('number', 'up_to'), word('percent_then'), slot('color', 'then')],
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return call('dualcolor', args[1], args[0], args[2])
    }
  },
  lingradient: {
    output: 'color',
    parts: [word('linear_gradient'), slot('number', 'angle'), entries()],
    entries: {
      parts: [slot('color'), slot('number', 'width')],
      initial: 2,
      minimum: 2
    },
    form: {
      always: true,
      title: true
    },
    compile: callBlock
  }
}
