import { getCSSColor } from '@utils/colors'
import { Constants } from '~/script/constants'
import { call, callBlock, closed, family, getObjectScript, groups, menu, slot, toObject, word } from './templates'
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
    title: 'Gradient',
    output: 'color',
    parts: [word('gradient'), slot('number', 'Value'), groups()],
    group: {
      parts: [slot('number', 'At'), slot('color')],
      addLabel: 'Add step',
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
      return closed(`gradient(${getObjectScript(context.groupStart, context.groups)}, $0)`)
    }
  },
  rgb: {
    ...COLOR_MODEL,
    title: 'RGB',
    parts: [family(), slot('number', 'Red'), slot('number', 'Green'), slot('number', 'Blue')],
    compile: callBlock
  },
  rgba: {
    ...COLOR_MODEL,
    title: 'RGBA',
    parts: [family(), slot('number', 'Red'), slot('number', 'Green'), slot('number', 'Blue'), slot('number', 'Opacity')],
    compile: callBlock
  },
  hsl: {
    ...COLOR_MODEL,
    title: 'HSL',
    parts: [family(), slot('number', 'Hue'), slot('number', 'Saturation'), slot('number', 'Lightness')],
    compile: callBlock
  },
  dualcolor: {
    title: 'Dual color',
    output: 'color',
    parts: [slot('color'), word('up to'), slot('number', 'Up to %'), word('% then'), slot('color', 'Then')],
    form: {
      always: true,
      title: true
    },
    compile: function (args) {
      return call('dualcolor', args[1], args[0], args[2])
    }
  },
  lingradient: {
    title: 'Linear gradient',
    output: 'color',
    parts: [word('linear gradient'), slot('number', 'Angle'), groups()],
    group: {
      parts: [slot('color'), slot('number', 'Width')],
      addLabel: 'Add stripe',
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
