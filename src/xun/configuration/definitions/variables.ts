import type { BlockMenuOption, BlockValueType, TableVariable } from '~/xun/configuration/types'
import { call, closed, joinSlots, localSlot, menu, nameField, range, slot } from './templates'
import type { BlockDefinition, BlockTypeContext, LocalBlockId, VariableBlockId } from './types'

export function getVariableKey(variable: TableVariable) {
  return variable.kind === 'constant' ? `@constant_${variable.id}` : `${variable.kind === 'function' ? 'function' : 'variable'}_${variable.id}`
}

export function getLocalKey(id: string) {
  return `local_${id.replace(/\d/g, (digit) => 'ghijklmnop'[Number(digit)])}`
}

function findVariable(id: string | undefined, variables: TableVariable[]) {
  return variables.find((entry) => String(entry.id) === id)
}

function getVariableType(variable: TableVariable | undefined, context: BlockTypeContext): BlockValueType {
  if (!variable) return 'any'

  return context.getType(
    variable.expression.root,
    context.variables.filter((entry) => entry !== variable)
  )
}

function getVariableOptions(variables: TableVariable[], isFunction: boolean): BlockMenuOption[] {
  return variables.filter((variable) => (variable.kind === 'function') === isFunction).map((variable) => ({ value: String(variable.id), label: variable.name.trim() || '?' }))
}

export const VARIABLE_BLOCKS: Record<VariableBlockId, BlockDefinition> = {
  table_variable: {
    output: function (block, context) {
      return getVariableType(findVariable(block.options.variable, context.variables), context)
    },
    parts: [menu('variable')],
    menus: {
      variable: {
        options: function (_, context) {
          return getVariableOptions(context.variables, false)
        },
        pieces: true
      }
    },
    compile: function (_, block, context) {
      const variable = findVariable(block.options.variable, context.variables)

      return variable ? getVariableKey(variable) : 'undefined'
    },
    script: function (block, context) {
      const variable = findVariable(block.options.variable, context.variables)

      return closed(`${variable?.kind === 'constant' ? '@' : ''}${variable?.name ?? '?'}`)
    }
  },
  table_function: {
    output: function (block, context) {
      return getVariableType(findVariable(block.options.function, context.variables), context)
    },
    parts: function (block, variables) {
      const variable = findVariable(block.options.function, variables)
      const parameters = variable ? variable.parameters.map((parameter) => slot('any', parameter)) : []

      return [menu('function'), ...parameters]
    },
    menus: {
      function: {
        options: function (_, context) {
          return getVariableOptions(context.variables, true)
        },
        pieces: true
      }
    },
    form: {
      always: true
    },
    compile: function (args, block) {
      return call(`function_${block.options.function}`, ...args)
    },
    script: function (block, context) {
      return closed(`${findVariable(block.options.function, context.variables)?.name ?? '?'}(${joinSlots(range(0, block.slots.length))})`)
    }
  },
  parameter: {
    output: 'any',
    parts: [menu('parameter')],
    menus: {
      parameter: {
        options: function (_, context) {
          return (context.parameters ?? []).map((label, index) => ({ value: String(index), label }))
        },
        pieces: true
      }
    },
    reads: 'cell',
    compile: function (_, block) {
      return `parameter_${block.options.parameter}`
    },
    script: function (block, context) {
      return closed(context.parameters?.[Number(block.options.parameter)] ?? '?')
    }
  },
  let: {
    title: 'Let',
    output: function (block, context) {
      return context.getType(block.slots[1] ?? null, context.variables)
    },
    parts: [nameField('Name'), slot('any', 'Be'), localSlot('any', 'Then')],
    form: {
      always: true,
      title: true
    },
    compile: function (args, block) {
      return call('let', getLocalKey(block.id), ...args)
    },
    script: function (block) {
      return closed(`let(${block.options.name || '?'}, $0, $1)`)
    }
  }
}

export const LOCAL_BLOCKS: Record<LocalBlockId, BlockDefinition> = {
  local: {
    output: 'any',
    parts: [menu('local')],
    menus: {
      local: {
        options: function () {
          return []
        },
        locals: true
      }
    },
    available: function () {
      return false
    },
    compile: function (_, block) {
      return getLocalKey(block.options.local ?? '')
    },
    script: function (block) {
      return closed(block.options.name || '?')
    }
  }
}
