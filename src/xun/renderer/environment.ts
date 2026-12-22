import { randomHash } from '@utils/hash'
import { toRecord } from '@utils/utils'
import { Constants } from '~/script/constants'
import { Expression, ExpressionScope, type ExpressionEnvironment, type ExpressionFunction, type ExpressionVariable, type SegmentedArray } from '~/script/expression'
import type { ScriptEntity } from '~/script/script'
import { type TableArray, type TableEntry } from '~/script/table'
import { CONFIG } from '~/sim/workers/base'
import { getVariableKey } from '~/xun/configuration/definitions/variables'
import { compileBlockExpression } from '~/xun/configuration/block-expression'
import type { TableVariable } from '~/xun/configuration/types'

type Definition = {
  variable: TableVariable
  name: string
  compiled: Expression
  parameters: string[]
}

export class TableEnvironment implements ExpressionEnvironment {
  theme = 'dark'
  identifier = randomHash()
  functions = Object.create(null) as Record<string, ExpressionFunction>
  variables = Object.create(null) as Record<string, ExpressionVariable>
  constants: Constants
  rowIndexes: Record<string, number> = {}
  timestamp?: number
  reference?: number
  tableArrayCurrent: SegmentedArray
  globalArrayCurrent: SegmentedArray
  listJoined?: unknown
  listMissing?: unknown
  listKicked?: unknown
  listClasses?: unknown
  /**
   * The guild or player the whole table is about, at the scan this environment shows
   */
  subject?: ScriptEntity
  subjectCompare?: ScriptEntity

  #compare?: TableEnvironment
  #unfiltered?: TableEnvironment
  #unfilteredArguments: [TableVariable[], TableArray | undefined, boolean]

  constructor(variables: TableVariable[], entries?: TableArray, comparing = false, shown?: TableEntry[]) {
    this.constants = new Constants(new Map(Constants.DEFAULT_CONSTANTS_VALUES))
    this.#unfilteredArguments = [variables, entries, comparing]

    this.timestamp = comparing ? entries?.reference : entries?.timestamp
    this.reference = entries?.reference

    const all = [...(entries ?? [])]
    const shownEntries = shown ?? all

    const toArray = (rows: TableEntry[]) => {
      const array = rows.map((entry): SegmentedArray => Object.assign([comparing ? entry.compare : entry.current, entry.compare], { segmented: true }))

      return Object.assign(array, { segmented: true })
    }

    this.tableArrayCurrent = toArray(shownEntries)
    this.globalArrayCurrent = shown ? toArray(all) : this.tableArrayCurrent

    this.listJoined = entries?.joined
    this.listMissing = entries?.missing
    this.listKicked = entries?.kicked
    this.subject = (comparing ? entries?.subject?.compare : entries?.subject?.current) as ScriptEntity | undefined
    this.subjectCompare = entries?.subject?.compare as ScriptEntity | undefined
    this.listClasses = shownEntries.reduce(
      (counts, entry) => {
        if (entry.current.Class in counts) {
          counts[entry.current.Class]++
        }

        return counts
      },
      toRecord(CONFIG.ids(), (id) => [id, 0])
    )

    shownEntries.forEach((entry, index) => {
      const player = comparing ? entry.compare : entry.current

      this.rowIndexes[`${player.LinkId}_${player.Timestamp}`] = index
    })

    this.#define(variables, !!shown)

    if (!comparing) {
      this.#compare = new TableEnvironment(variables, entries, true, shown)
    }
  }

  get compare(): TableEnvironment {
    return this.#compare ?? this
  }

  create(text: string) {
    try {
      return Expression.create(text, this)
    } catch {
      return null
    }
  }

  evaluate(compiled: Expression | null | undefined, scope = new ExpressionScope(this)) {
    try {
      return compiled?.eval(scope)
    } catch {
      return undefined
    }
  }

  #define(variables: TableVariable[], filtered: boolean) {
    const definitions: Definition[] = []

    for (const variable of variables) {
      const name = getVariableKey(variable)
      const compiled = this.create(compileBlockExpression(variable.expression, variables))
      if (!compiled) continue

      definitions.push({
        variable,
        name,
        compiled,
        parameters: variable.kind === 'function' ? variable.parameters.map((_, index) => `parameter_${index}`) : []
      })
    }

    const loops = this.#findLoops(definitions)

    for (const definition of definitions) {
      if (loops.has(definition.name) || definition.variable.kind === 'constant') continue

      if (definition.variable.kind === 'function') {
        this.functions[definition.name] = {
          ast: definition.compiled,
          args: definition.parameters
        }
      } else if (definition.variable.kind === 'table' || (definition.variable.kind === 'all' && !filtered)) {
        this.#defineTableVariable(definition.name, definition.compiled)
      } else if (definition.variable.kind === 'all') {
        this.#defineUnfiltered(definition.name, definition.compiled)
      } else {
        this.variables[definition.name] = {
          ast: definition.compiled,
          type: 'local'
        }
      }
    }

    for (const definition of definitions) {
      if (definition.variable.kind === 'constant' && !loops.has(definition.name)) {
        this.constants.add(definition.name.slice(1), this.evaluate(definition.compiled) ?? null)
      }
    }
  }

  #defineTableVariable(name: string, ast: Expression) {
    const compute = () => this.evaluate(ast, new ExpressionScope(this).with(this.subject, this.subjectCompare).addSelf(this.tableArrayCurrent)) ?? null

    let value: unknown

    this.variables[name] = {
      ast,
      type: 'table',
      get value() {
        return (value ??= compute())
      }
    }
  }

  #defineUnfiltered(name: string, ast: Expression) {
    const compute = () => {
      this.#unfiltered ??= new TableEnvironment(...this.#unfilteredArguments)

      return this.#unfiltered.variables[name]?.value ?? null
    }

    let value: unknown

    this.variables[name] = {
      ast,
      type: 'table',
      get value() {
        return (value ??= compute())
      }
    }
  }

  #findLoops(definitions: Definition[]) {
    const uses = new Map(definitions.map((definition) => [definition.name, this.#getNames(definition)]))
    const loops = new Set<string>()

    for (const name of uses.keys()) {
      const visited = new Set<string>()
      const queue = [name]

      while (queue.length > 0) {
        for (const used of uses.get(queue.pop() as string) ?? []) {
          if (used === name) {
            loops.add(name)
          } else if (uses.has(used) && !visited.has(used)) {
            visited.add(used)
            queue.push(used)
          }
        }
      }
    }

    return loops
  }

  #getNames(definition: Definition) {
    const names = new Set<string>()

    const collect = (node: unknown) => {
      if (typeof node === 'string') {
        names.add(node)
      } else if (Array.isArray(node)) {
        node.forEach(collect)
      } else if (typeof node === 'object' && node !== null && !('op' in node && node.op === '__value')) {
        Object.values(node).forEach(collect)
      }
    }

    collect(definition.compiled.root)
    collect(definition.compiled.subexpressions)

    for (const parameter of definition.parameters) {
      names.delete(parameter)
    }

    return names
  }
}
