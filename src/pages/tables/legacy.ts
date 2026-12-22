import { COLOR_MAP, getCSSColor, getCSSFont, parseColor } from '@utils/colors'
import { cloneData } from '@utils/utils'
import { ARG_FORMATTERS, ScriptCommands, ScriptType, TableType as LegacyTableType } from '~/script/commands'
import { Constants } from '~/script/constants'
import { Expression, type ExpressionNode, type ExpressionNodeObject, type ExpressionVariable } from '~/script/expression'
import { TABLE_EXPRESSION_CONFIG, type HeaderMapping } from '~/script/expression-config'
import { ScriptParser } from '~/script/parser'
import type { RuleCondition } from '~/script/script'
import { createBlock, createBlockExpression, createLiteral, getFreeLocalName } from '~/xun/configuration/block-expression'
import { BLOCKS, getBlockParts, getMenuOptions, isBlock } from '~/xun/configuration/blocks'
import { createBorders, createColumn, createPage, createSection, createSettings, createDynamicValue, createTableContent } from '~/xun/configuration/defaults'
import { ENTITIES } from '~/xun/configuration/definitions/data'
import { callBlock } from '~/xun/configuration/definitions/templates'
import type { BlockId } from '~/xun/configuration/definitions/types'
import type { TableBlock, TableBorders, TableColumn, TableConfiguration, TableFormat, TableHorizontal, TableLine, TableNode, TableSection, TableSettings, TableSortLevel, TableDynamicValue, TableType, TableVariable, TableVariableKind } from '~/xun/configuration/types'

type LegacyRule = {
  condition: RuleCondition
  reference: unknown
  value: unknown
}

type LegacyBorder = 'none' | 'left' | 'right' | 'both' | 'top' | 'bottom'

/**
 * Settings that a header takes from its category and from the top of the script when it sets nothing itself
 */
type LegacyShared = {
  width?: number
  align?: TableHorizontal
  alignTitle?: TableHorizontal
  border?: LegacyBorder
  difference?: boolean
  flip?: boolean
  brackets?: boolean
  below?: boolean
  visible?: boolean
  background?: string
  text?: string
  empty?: string
  emptyColor?: string
  padding?: number
}

type LegacyOrder = {
  descending: boolean
  index: number | undefined
}

type LegacyColumnOrder = {
  column: number
  order: LegacyOrder
}

type LegacyRuleName = 'above or equal' | 'below or equal' | 'equal or above' | 'equal or below' | 'above' | 'below' | 'equal'

type LegacyLined = 'off' | 'on' | 'thin' | 'thick'

type LegacyFormat = 'number' | 'fnumber' | 'spaced_number' | 'nnumber' | 'exponential_number' | 'date' | 'bool' | 'boolean' | 'datetime' | 'time' | 'duration' | 'weekday' | 'image' | 'default'

type LegacyHeader = {
  name: string
  shared: LegacyShared
  alias?: string
  nameExpression?: string
  value?: string
  format?: string
  changeFormat?: string
  sort?: string
  colorExpression?: string
  colorRules: LegacyRule[]
  valueRules: LegacyRule[]
  split?: number
  order?: LegacyOrder
}

type LegacyCategory = {
  name: string
  shared: LegacyShared
  headers: LegacyHeader[]
}

type LegacyGlobals = {
  server?: number
  name?: number
  indexed?: boolean
  leftCategory?: boolean
  widthPolicy?: string
  limit?: number
  font?: string
  stickyHeaders?: boolean
  rowHeight?: number
  lined?: number
  borderColor?: string
  orderAllBy?: string
  discard: string[]
  discardReference: string[]
}

type LegacyVariable = {
  name: string
  kind: TableVariableKind
  parameters: string[]
  text: string
}

type LegacyReader = {
  category: LegacyCategory | null
  header: LegacyHeader | null
  /**
   * Inside a define or row block, whose settings are left out
   */
  ignored: boolean
  /**
   * Inside an embed block, whose headers are left out
   */
  embedded: boolean
}

type LegacyScript = {
  shared: LegacyShared
  categories: LegacyCategory[]
  globals: LegacyGlobals
  variables: LegacyVariable[]
  constants: Constants
}

export function convertLegacyScript(text: string, type: TableType): TableConfiguration {
  const script = readScript(text, type)
  const settings = createSettings()

  const variables = script.variables.map(function (entry, index): TableVariable {
    return {
      id: index + 1,
      kind: entry.kind,
      name: entry.name,
      parameters: entry.parameters,
      expression: createBlockExpression()
    }
  })

  const context = createLegacyContext(script.constants, variables)

  script.variables.forEach(function (entry, index) {
    variables[index].expression.root = convertLegacyExpression(entry.text, context, false, entry.parameters)
  })

  let nextId = 1

  function createId() {
    return nextId++
  }

  const orders: LegacyColumnOrder[] = []

  const sections = script.categories.map(function (category) {
    const section = createSection(createId(), category.name)

    for (const header of category.headers) {
      const column = createLegacyColumn(header, category, script, context, createId())
      if (!column) continue

      section.columns.push(column)

      if (header.order) {
        orders.push({ column: column.id, order: header.order })
      }
    }

    return section
  })

  if (!script.globals.leftCategory) {
    sections.unshift(createLeftSection(type, script, context, createId))
  }

  if (script.globals.indexed && sections.length > 0) {
    const index = createColumn(createId(), '#', createBlockExpression(createBlock('row_index')))
    index.width = 50

    styleLeftColumn(index, script.shared, context)
    sections[0].columns.unshift(index)
  }

  const borderColor = script.globals.borderColor
  if (borderColor) {
    for (const section of sections.slice(0, -1)) {
      section.borders.right = createLine('thin', borderColor)
    }
  }

  applyGlobals(settings, script.globals, context, orders)

  return {
    type,
    name: '',
    description: '',
    variables: context.variables,
    page: createPage({
      ...createTableContent(1),
      sections,
      settings
    })
  }
}

const LEGACY_TABLE_TYPES: Record<TableType, LegacyTableType> = {
  guild: LegacyTableType.Group,
  player: LegacyTableType.Player,
  players: LegacyTableType.Players,
  guilds: LegacyTableType.Groups
}

const RULES: Record<LegacyRuleName, RuleCondition> = {
  'above or equal': 'ae',
  'below or equal': 'be',
  'equal or above': 'ae',
  'equal or below': 'be',
  above: 'a',
  below: 'b',
  equal: 'e'
}

const LARGE_ROW_HEIGHT = 56.7

const LINED: Record<LegacyLined, number> = {
  off: 0,
  on: 1,
  thin: 1,
  thick: 2
}

function readScript(text: string, type: TableType): LegacyScript {
  const script: LegacyScript = {
    shared: {},
    categories: [],
    globals: {
      discard: [],
      discardReference: []
    },
    variables: [],
    constants: new Constants(new Map(Constants.DEFAULT_CONSTANTS_VALUES))
  }

  const state: LegacyReader = {
    category: null,
    header: null,
    ignored: false,
    embedded: false
  }

  function fetch(value: string) {
    return script.constants.fetch(value)
  }

  function fetchColor(value: string) {
    return toHexColor(fetch(value)) || undefined
  }

  function setShared<TKey extends keyof LegacyShared>(key: TKey, value: LegacyShared[TKey]) {
    if (state.ignored || (state.embedded && !state.header) || value === undefined) return

    const target = state.header?.shared ?? state.category?.shared ?? script.shared
    target[key] = value
  }

  function closeHeader(ignored: boolean) {
    state.header = null
    state.ignored = ignored
  }

  function openHeader(name: string) {
    const header: LegacyHeader = {
      name,
      shared: {},
      colorRules: [],
      valueRules: []
    }

    state.header = header
    state.ignored = false

    if (state.category && !state.embedded) {
      state.category.headers.push(header)
    }
  }

  function openCategory(name: string) {
    const category: LegacyCategory = {
      name,
      shared: {},
      headers: []
    }

    script.categories.push(category)

    state.category = category
    state.header = null
    state.ignored = false
    state.embedded = false
  }

  function addVariable(name: string, variableKind: TableVariableKind, value: string, parameters: string[] = []) {
    script.variables = script.variables.filter((entry) => entry.name !== name)
    script.variables.push({ name, kind: variableKind, parameters, text: value })
  }

  for (const line of ScriptParser.handleMacros(text, { table: LEGACY_TABLE_TYPES[type] })) {
    const command = ScriptCommands.find((entry) => !entry.metadata.evalNever && (entry.type & ScriptType.Table) !== 0 && entry.is(line))
    if (!command) continue

    const params = command.parseParams(line)
    const current = state.ignored ? null : state.header

    switch (command.key) {
      case 'MACRO_CONST':
        script.constants.add(params[0], params[1])
        break
      case 'TABLE_CATEGORY':
        openCategory(params[1] ?? '')
        break
      case 'TABLE_LEFT_CATEGORY':
        script.globals.leftCategory = true
        openCategory('')
        break
      case 'TABLE_HEADER':
        openHeader(params[1] ?? '')
        break
      case 'TABLE_GROUPED_HEADER':
        openHeader(params[1] ?? '')
        setSplit(state.header, Number(params[2]))
        break
      case 'TABLE_HEADER_REPEAT':
        setSplit(current, Number(params[0]))
        break
      case 'TABLE_DEFINE':
      case 'TABLE_ROW':
        closeHeader(true)
        break
      case 'TABLE_EMBED':
        closeHeader(false)
        state.embedded = true
        break
      case 'TABLE_EMBED_END':
        closeHeader(false)
        state.embedded = false
        break
      case 'TABLE_PUSH':
      case 'TABLE_ROW_COMPACT':
        closeHeader(false)
        break
      case 'TABLE_EXPRESSION':
        if (current) current.value = params[0]
        break
      case 'TABLE_ALIAS':
        if (current) {
          current.alias = String(fetch(params[0]))
        } else if (state.category && !state.ignored && !state.embedded) {
          state.category.name = String(fetch(params[0]))
        }
        break
      case 'TABLE_ALIAS_EXPRESSION':
        if (current) current.nameExpression = params[0]
        break
      case 'TABLE_FORMAT':
      case 'TABLE_FORMAT_LONG':
        if (current) current.format = params[0]
        break
      case 'TABLE_FORMAT_DIFFERENCE':
        if (current) current.changeFormat = params[0]
        break
      case 'TABLE_ORDER':
        if (current) current.sort = params[0]
        break
      case 'TABLE_GLOBAL_ORDER':
      case 'TABLE_GLOBAL_ORDER_INDEXED':
        if (current) current.order = { descending: params[0] === 'des', index: params[1] === undefined ? undefined : Number(params[1]) }
        break
      case 'TABLE_COLOR_EXPRESSION':
        if (current) current.colorExpression = params[0]
        break
      case 'TABLE_COLOR_DEFAULT':
        addRule(current?.colorRules, 'd', 0, fetchColor(params[0]))
        break
      case 'TABLE_COLOR_RULE':
        addRule(current?.colorRules, RULES[params[0] as LegacyRuleName], fetch(params[1]), fetchColor(params[2]))
        break
      case 'TABLE_VALUE_DEFAULT':
        addRule(current?.valueRules, 'd', 0, fetch(params[0]))
        break
      case 'TABLE_VALUE_RULE':
        addRule(current?.valueRules, RULES[params[0] as LegacyRuleName], fetch(params[1]), fetch(params[2]))
        break
      case 'TABLE_BACKGROUND':
        setShared('background', fetchColor(params[0]))
        break
      case 'TABLE_TEXT':
        setShared('text', params[0] === 'auto' ? undefined : params[0])
        break
      case 'TABLE_WIDTH':
        setShared('width', toNumber(fetch(params[0])))
        break
      case 'TABLE_ALIGN':
        setShared('align', params[0] as TableHorizontal)
        break
      case 'TABLE_ALIGN_LONG':
        setShared('align', params[0] as TableHorizontal)
        setShared('alignTitle', params[1] as TableHorizontal)
        break
      case 'TABLE_BORDER':
        setShared('border', params[0] as LegacyBorder)
        break
      case 'TABLE_SHARED_DIFFERENCE':
        setShared('difference', params[0] === 'on')
        break
      case 'TABLE_SHARED_FLIP':
        setShared('flip', params[0] === 'on')
        break
      case 'TABLE_SHARED_BRACKETS':
      case 'TABLE_SHARED_DIFFERENCE_BRACKETS':
        setShared('brackets', params[0] !== 'off')
        break
      case 'TABLE_SHARED_DIFFERENCE_POSITION':
        setShared('below', true)
        break
      case 'TABLE_SHARED_VISIBLE':
        setShared('visible', params[0] === 'on')
        break
      case 'TABLE_NOT_DEFINED_VALUE':
        setShared('empty', String(fetch(params[0])))
        break
      case 'TABLE_NOT_DEFINED_COLOR':
        setShared('emptyColor', fetchColor(params[0]))
        break
      case 'TABLE_PADDING':
        setShared('padding', toPixels(params[0]))
        break
      case 'TABLE_SERVER':
        script.globals.server = params[0] === 'on' ? 100 : params[0] === 'off' ? 0 : toNumber(fetch(params[0]))
        break
      case 'TABLE_NAME':
        script.globals.name = toNumber(fetch(params[0]))
        break
      case 'TABLE_INDEXED':
        script.globals.indexed = params[1] !== 'off'
        break
      case 'TABLE_WIDTH_POLICY':
        script.globals.widthPolicy = params[0]
        break
      case 'TABLE_GLOBAL_LIMIT':
        script.globals.limit = Number(params[0])
        break
      case 'TABLE_FONT':
        script.globals.font = params[0]
        break
      case 'TABLE_GLOBAL_STICKY_HEADERS':
        script.globals.stickyHeaders = params[1] !== 'off'
        break
      case 'TABLE_ROW_HEIGHT':
        script.globals.rowHeight = Number(params[0])
        break
      case 'TABLE_GLOBAL_LARGE_ROWS':
        script.globals.rowHeight = params[1] === 'off' ? 0 : LARGE_ROW_HEIGHT
        break
      case 'TABLE_GLOBAL_LINED':
        script.globals.lined = params[1] === undefined ? 1 : LINED[params[1] as LegacyLined]
        break
      case 'TABLE_BORDER_COLOR':
        script.globals.borderColor = fetchColor(params[0])
        break
      case 'TABLE_ORDER_ALL':
        script.globals.orderAllBy = params[0]
        break
      case 'TABLE_DISCARD':
        script.globals.discard.push(params[0])
        break
      case 'TABLE_FLAG':
        script.globals.discardReference.push(params[0])
        break
      case 'VARIABLE_LOCAL':
        addVariable(params[0], 'row', params[1])
        break
      case 'VARIABLE_TABLE':
      case 'VARIABLE_TABLE_SHORT':
      case 'VARIABLE_TABLE_LONG':
        addVariable(params[0], 'table', params[1])
        break
      case 'VARIABLE_GLOBAL':
      case 'VARIABLE_GLOBAL_SHORT':
        addVariable(params[0], 'all', params[1])
        break
      case 'TABLE_FUNCTION':
        addVariable(
          params[0],
          'function',
          params[2],
          params[1].split(',').map((parameter) => parameter.trim())
        )
        break
    }
  }

  return script
}

function setSplit(header: LegacyHeader | null, count: number) {
  if (header && count > 0) {
    header.split = count
  }
}

function addRule(rules: LegacyRule[] | undefined, condition: RuleCondition | undefined, reference: unknown, value: unknown) {
  if (rules && condition && reference !== undefined && value !== undefined) {
    rules.push({ condition, reference, value })
  }
}

function toNumber(value: unknown) {
  const number = Number(value)

  return isNaN(number) ? undefined : number
}

function toPixels(value: string) {
  const match = /^(\d+(?:\.\d+)?)(?:px)?$/.exec(value.trim())

  return match && (match[2] !== undefined || Number(match[1]) === 0) ? Number(match[1]) : undefined
}

function getMapping(name: string): HeaderMapping | undefined {
  const config = TABLE_EXPRESSION_CONFIG.find(name, 'header')

  return config && !config.data.disabled ? config.data : undefined
}

function createLegacyColumn(header: LegacyHeader, category: LegacyCategory, script: LegacyScript, context: LegacyContext, id: number): TableColumn | null {
  const mapping = getMapping(header.name)
  if (header.value === undefined && !mapping) return null

  const value = header.value === undefined ? createBlock('header', { header: header.name }) : convertLegacyExpression(header.value, context, false)
  const column = createColumn(id, header.alias ?? header.name, createBlockExpression(value))
  const own = header.shared
  const merged: LegacyShared = {
    ...script.shared,
    ...category.shared,
    ...own
  }

  if (header.nameExpression !== undefined) {
    column.name = toDynamicValue(column.name.value, convertLegacyExpression(header.nameExpression, context, false))
  }

  const cell = column.cells.layout.slots[0].content
  const cellStyle = cell.style

  column.width = own.width ?? (mapping?.width === undefined ? (merged.width ?? null) : null)
  const visible = own.visible ?? mapping?.visible ?? merged.visible ?? true

  cell.format = visible ? createFormat(header, context) : toDynamicValue<TableFormat | null>(null, createLiteral('text', ''))
  column.sort = createBlockExpression(header.sort === undefined ? null : convertLegacyExpression(header.sort, context, true))

  const split = header.split ?? mapping?.grouped

  if (split) {
    column.repeat = {
      ...column.repeat,
      mode: 'split',
      count: split
    }
  }

  cell.change.shown = own.difference ?? mapping?.difference ?? merged.difference ?? false
  cell.change.inverted = own.flip ?? (mapping?.flip === undefined ? (merged.flip ?? null) : null)
  cell.change.brackets = merged.brackets ?? false
  cell.change.position = merged.below ? 'below' : 'inline'
  cell.change.format = createChangeFormat(header, cell.format, context)

  cellStyle.alignment.horizontal = merged.align ?? null
  cellStyle.padding.left = merged.padding ?? null
  column.heading.layout.slots[0].content.style.alignment.horizontal = merged.alignTitle ?? null

  if (merged.text !== undefined) {
    cellStyle.foreground = toColorValue(convertLegacyExpression(merged.text, context, true))
  }

  column.cells.background = toColorValue(createBackground(header, merged, context))
  column.borders = createLegacyBorders(merged.border, script.globals.borderColor)

  const empty = column.empty.layout.slots[0].content

  empty.text.value = merged.empty ?? '?'
  empty.style = cloneData(cellStyle)
  column.empty.shown = true

  if (merged.emptyColor !== undefined) {
    column.empty.background = createDynamicValue<string | null>(merged.emptyColor)
  } else if (!column.cells.background.dynamic) {
    column.empty.background = column.cells.background
  }

  return column
}

function toDynamicValue<TValue>(value: TValue, node: TableNode): TableDynamicValue<TValue> {
  if (node === null) {
    return createDynamicValue(value)
  }

  return {
    value,
    expression: createBlockExpression(node),
    dynamic: true
  }
}

function toColorValue(node: TableNode): TableDynamicValue<string | null> {
  if (node !== null && !isBlock(node) && node.kind === 'color') {
    return createDynamicValue<string | null>(String(node.value))
  }

  return toDynamicValue<string | null>(null, node)
}

const FORMATS: Record<LegacyFormat, TableFormat | null> = {
  number: 'number',
  fnumber: 'fnumber',
  spaced_number: 'fnumber',
  nnumber: 'nnumber',
  exponential_number: 'exponential_number',
  date: 'date',
  bool: 'boolean',
  boolean: 'boolean',
  datetime: 'datetime',
  time: 'time',
  duration: 'duration',
  weekday: 'weekday',
  image: 'image',
  default: null
}

function isNamedFormat(text: string): text is LegacyFormat {
  return Object.prototype.hasOwnProperty.call(ARG_FORMATTERS, text) && text in FORMATS
}

function createFormat(header: LegacyHeader, context: LegacyContext): TableDynamicValue<TableFormat | null> {
  const format = header.format

  if (header.valueRules.length === 0) {
    if (format === undefined) {
      return createDynamicValue<TableFormat | null>(null)
    } else if (isNamedFormat(format)) {
      return createDynamicValue(FORMATS[format])
    }

    return toDynamicValue<TableFormat | null>(null, convertLegacyExpression(format, context, true))
  }

  const formatted = format === undefined ? createEnumerationName(header.name) : isNamedFormat(format) ? createFormatterBlock(FORMATS[format]) : convertLegacyExpression(format, context, true)

  return toDynamicValue<TableFormat | null>(null, createRuleChain(header.valueRules, convertLegacyValue, formatted))
}

function createEnumerationName(name: string): TableNode {
  const enumeration = TABLE_EXPRESSION_CONFIG.get(name)?.nameEnumeration
  if (!enumeration) return createBlock('this')

  return createBlock('at', {}, [createBlock('add', {}, [createBlock('this'), createLiteral('number', 1)]), createBlock('enumeration', { enumeration })])
}

function createFormatterBlock(format: TableFormat | null): TableNode {
  if (format !== null && format in BLOCKS && BLOCKS[format as BlockId].output === 'text') {
    return createBlock(format as BlockId, {}, [createBlock('this')])
  }

  return createBlock('this')
}

function createChangeFormat(header: LegacyHeader, format: TableDynamicValue<TableFormat | null>, context: LegacyContext): TableDynamicValue<TableFormat | null> {
  const text = header.changeFormat

  if (text === undefined || text === 'off') {
    return createDynamicValue<TableFormat | null>(null)
  } else if (text === 'on') {
    return format
  } else if (isNamedFormat(text)) {
    return createDynamicValue(FORMATS[text])
  }

  return toDynamicValue<TableFormat | null>(null, convertLegacyExpression(text, context, true))
}

function createBackground(header: LegacyHeader, merged: LegacyShared, context: LegacyContext): TableNode {
  if (header.colorExpression !== undefined) {
    return createRuleChain(header.colorRules, createColor, convertLegacyExpression(header.colorExpression, context, true))
  }

  return createRuleChain(header.colorRules, createColor, merged.background === undefined ? null : createLiteral('color', merged.background))
}

function createColor(value: unknown): TableNode {
  return typeof value === 'string' && value !== '' ? createLiteral('color', value) : null
}

const RULE_BLOCKS: Record<Exclude<RuleCondition, 'd' | 'db'>, BlockId> = {
  e: 'equal',
  a: 'greater',
  b: 'lower',
  ae: 'greater_equal',
  be: 'lower_equal'
}

function createRuleChain(rules: LegacyRule[], toNode: (value: unknown) => TableNode, otherwise: TableNode): TableNode {
  const slots: TableNode[] = []

  for (const rule of rules) {
    if (rule.condition === 'd' || rule.condition === 'db') {
      return finishChain(slots, toNode(rule.value))
    }

    slots.push(createBlock(RULE_BLOCKS[rule.condition], {}, [createBlock('this'), convertLegacyValue(rule.reference)]), toNode(rule.value))
  }

  return finishChain(slots, otherwise)
}

function finishChain(slots: TableNode[], otherwise: TableNode): TableNode {
  return slots.length === 0 ? otherwise : createBlock('if', {}, [...slots, otherwise])
}

const BORDER_EDGES: Record<LegacyBorder, (keyof TableBorders)[]> = {
  none: [],
  left: ['left'],
  right: ['right'],
  both: ['left', 'right'],
  top: ['top'],
  bottom: ['bottom']
}

function createLegacyBorders(border: LegacyBorder | undefined, color: string | undefined): TableBorders {
  const borders = createBorders()

  for (const edge of BORDER_EDGES[border ?? 'none']) {
    borders[edge] = createLine('thin', color)
  }

  return borders
}

function createLine(width: TableLine['width'], color: string | undefined): TableLine {
  return {
    width,
    color: color ?? '#ffffff'
  }
}

function styleLeftColumn(column: TableColumn, shared: LegacyShared, context: LegacyContext) {
  if (shared.background !== undefined) {
    column.cells.background = createDynamicValue<string | null>(shared.background)
  }

  if (shared.text !== undefined) {
    column.cells.layout.slots[0].content.style.foreground = toColorValue(convertLegacyExpression(shared.text, context, true))
  }
}

function createLeftSection(type: TableType, script: LegacyScript, context: LegacyContext, createId: () => number): TableSection {
  const section = createSection(createId(), '')
  const globals = script.globals
  const nameWidth = Math.max(100, globals.name ?? 250)

  function addColumn(name: string, header: string, width: number) {
    const column = createColumn(createId(), name, createBlockExpression(createBlock('header', { header })))
    column.width = width

    styleLeftColumn(column, script.shared, context)
    section.columns.push(column)
  }

  if (type === 'player') {
    addColumn('Date', 'Timestamp', 200)
  } else if (type === 'guild') {
    addColumn('Name', 'Name', nameWidth)
  } else {
    const serverWidth = globals.server ?? 100

    if (serverWidth > 0) {
      addColumn('Server', 'Prefix', serverWidth)
    }

    addColumn('Name', 'Name', nameWidth)
  }

  return section
}

function applyGlobals(settings: TableSettings, globals: LegacyGlobals, context: LegacyContext, orders: LegacyColumnOrder[]) {
  settings.widthPolicy = globals.widthPolicy === 'strict' ? 'fixed' : 'grow'
  settings.rows.limit = globals.limit ?? null
  settings.stickyHeadings = globals.stickyHeaders ?? false

  if (globals.font) {
    const style = new Option().style
    style.font = getCSSFont(globals.font)

    settings.table.font = style.fontFamily.replace(/"/g, '') || settings.table.font
  }

  if (globals.rowHeight) {
    settings.table.rowHeight = createDynamicValue<number | null>(globals.rowHeight)
  }

  if (globals.lined) {
    settings.table.borders.rows = createLine(globals.lined === 2 ? 'thick' : 'thin', globals.borderColor)
    settings.table.borders.columns = createLine(globals.lined === 2 ? 'thick' : 'thin', globals.borderColor)
  }

  if (globals.discard.length > 0) {
    settings.rows.entityFilter = createBlockExpression(createBlock('not', {}, [createAnyOf(globals.discard, context)]))
  }

  if (globals.discardReference.length > 0) {
    settings.rows.entityReferenceFilter = createBlockExpression(createAnyOf(globals.discardReference, context))
  }

  settings.rows.sort = createSortLevels(globals, context, orders)
}

function createAnyOf(texts: string[], context: LegacyContext): TableNode {
  const nodes = texts.map(function (text) {
    return convertLegacyExpression(text, context, false)
  })

  return nodes.length === 1 ? nodes[0] : createBlock('or', {}, nodes)
}

function createSortLevels(globals: LegacyGlobals, context: LegacyContext, orders: LegacyColumnOrder[]): TableSortLevel[] {
  if (globals.orderAllBy !== undefined) {
    return [
      {
        id: 1,
        target: 'expression',
        targetId: null,
        expression: createBlockExpression(convertLegacyExpression(globals.orderAllBy, context, false)),
        descending: true
      }
    ]
  }

  const sorted: LegacyColumnOrder[] = []

  for (const entry of orders) {
    sorted.splice(entry.order.index ?? sorted.length, 0, entry)
  }

  return sorted.map(function (entry, index): TableSortLevel {
    return {
      id: index + 1,
      target: 'column',
      targetId: entry.column,
      expression: createBlockExpression(),
      descending: entry.order.descending
    }
  })
}

/**
 * What the expressions of one old script share while they turn into pieces
 */
type LegacyContext = {
  /**
   * Constants of the script, the built-in ones included
   */
  constants: Constants
  /**
   * Variables and functions of the script, embedded ones get added while converting
   */
  variables: TableVariable[]
  /**
   * The variable or function behind each name the script uses
   */
  names: Map<string, TableVariable>
}

type LegacyScope = {
  expression: Expression
  /**
   * The field has a cell value that a plain this points to
   */
  cell: boolean
  /**
   * Loop pieces around the converted node, the innermost last
   */
  loops: TableBlock[]
  parameters: string[]
}

type LegacyEntry = {
  key: ExpressionNode
  val: ExpressionNode
}

type LegacyOperator = '__add' | '__subtract' | '__multiply' | '__divide' | '__divide_integer' | '__modulo' | '__power' | '__greater' | '__greater_equal' | '__lower' | '__lower_equal' | '__equal' | '__not_equal' | '__like' | '__negate' | '__invert'

type LegacyVariableType = 'table' | 'global' | 'local'

type ReorderedCall = 'at' | 'indexof' | 'slice' | 'makearray' | 'dualcolor' | 'truncateString' | 'img' | 'class_img'

function createLegacyContext(constants: Constants, variables: TableVariable[]): LegacyContext {
  return {
    constants,
    variables,
    names: new Map(
      variables.map(function (variable): [string, TableVariable] {
        return [variable.name, variable]
      })
    )
  }
}

function convertLegacyExpression(text: string, context: LegacyContext, cell: boolean, parameters: string[] = []): TableNode {
  const embedded = {
    variables: Object.create(null) as Record<string, ExpressionVariable>
  }

  const expression = new Expression(text, embedded)
  if (!expression.isValid()) return null

  for (const name of Object.keys(embedded.variables)) {
    addEmbeddedVariable(name, embedded.variables[name], context)
  }

  return convertNode(expression.root, { expression, cell, loops: [], parameters }, context)
}

function convertLegacyValue(value: unknown): TableNode {
  if (typeof value === 'number') {
    return createLiteral('number', value)
  } else if (typeof value === 'boolean') {
    return createLiteral('boolean', value)
  } else if (typeof value === 'string') {
    return value.trim() !== '' && !isNaN(Number(value)) ? createLiteral('number', Number(value)) : createLiteral('text', value)
  }

  return null
}

const EMBEDDED_KINDS: Record<LegacyVariableType, TableVariableKind> = {
  table: 'table',
  global: 'all',
  local: 'row'
}

function addEmbeddedVariable(name: string, variable: ExpressionVariable, context: LegacyContext) {
  if (context.names.has(name)) return

  const entry: TableVariable = {
    id: Math.max(0, ...context.variables.map((existing) => existing.id)) + 1,
    kind: EMBEDDED_KINDS[variable.type as LegacyVariableType] ?? 'table',
    name: name.startsWith('__') ? '' : name,
    parameters: [],
    expression: createBlockExpression()
  }

  context.variables.push(entry)
  context.names.set(name, entry)

  entry.expression.root = convertNode(variable.ast.root, { expression: variable.ast, cell: false, loops: [], parameters: [] }, context)
}

function convertNode(node: ExpressionNode | false, scope: LegacyScope, context: LegacyContext): TableNode {
  if (typeof node === 'number') {
    return createLiteral('number', node)
  } else if (typeof node === 'string') {
    return convertName(node, scope, context)
  } else if (typeof node !== 'object' || node === null) {
    return null
  } else if (node.op === '__value') {
    return node.args === undefined || node.args === null ? null : convertPlainValue(node.args)
  }

  return convertOperation(node, scope, context)
}

function convertPlainValue(value: unknown): TableNode {
  if (typeof value === 'number') {
    return createLiteral('number', value)
  } else if (typeof value === 'boolean') {
    return createLiteral('boolean', value)
  }

  return createLiteral('text', String(value))
}

function convertAll(nodes: ExpressionNode[], scope: LegacyScope, context: LegacyContext) {
  return nodes.map(function (node) {
    return convertNode(node, scope, context)
  })
}

const OPERATORS: Record<LegacyOperator, BlockId> = {
  __add: 'add',
  __subtract: 'subtract',
  __multiply: 'multiply',
  __divide: 'divide',
  __divide_integer: 'divide_integer',
  __modulo: 'modulo',
  __power: 'power',
  __greater: 'greater',
  __greater_equal: 'greater_equal',
  __lower: 'lower',
  __lower_equal: 'lower_equal',
  __equal: 'equal',
  __not_equal: 'not_equal',
  __like: 'like',
  __negate: 'negate',
  __invert: 'not'
}

function convertOperation(node: ExpressionNodeObject, scope: LegacyScope, context: LegacyContext): TableNode {
  const args = Array.isArray(node.args) ? (node.args as ExpressionNode[]) : []

  if (node.op in OPERATORS) {
    return createBlock(OPERATORS[node.op as LegacyOperator], {}, convertAll(args, scope, context))
  }

  switch (node.op) {
    case '__and':
    case '__or':
      return createBlock(node.op === '__and' ? 'and' : 'or', {}, convertAll(flattenChain(node, node.op), scope, context))
    case '__condition':
      return createBlock('if', {}, convertAll(flattenCondition(node), scope, context))
    case '__array':
      return createBlock(
        'array_of',
        {},
        (node.args as LegacyEntry[]).map(function (entry) {
          return convertNode(entry.val, scope, context)
        })
      )
    case '__object':
      return createBlock(
        'object',
        {},
        (node.args as LegacyEntry[]).flatMap(function (entry) {
          return [convertNode(entry.key, scope, context), convertNode(entry.val, scope, context)]
        })
      )
    case '__at':
      return createBlock('property', {}, [convertNode(args[1], scope, context), convertNode(args[0], scope, context)])
    case '__call':
      return null
  }

  return convertCall(node.op, args, scope, context)
}

function flattenChain(node: ExpressionNode, op: string): ExpressionNode[] {
  if (typeof node === 'object' && node !== null && node.op === op) {
    return (node.args as ExpressionNode[]).flatMap(function (child) {
      return flattenChain(child, op)
    })
  }

  return [node]
}

function flattenCondition(node: ExpressionNodeObject): ExpressionNode[] {
  const args = node.args as ExpressionNode[]
  const otherwise = args[2]

  if (typeof otherwise === 'object' && otherwise !== null && otherwise.op === '__condition') {
    return [args[0], args[1], ...flattenCondition(otherwise)]
  }

  return [args[0], args[1], otherwise]
}

const REORDERED_CALLS: Record<ReorderedCall, true> = {
  at: true,
  indexof: true,
  slice: true,
  makearray: true,
  dualcolor: true,
  truncateString: true,
  img: true,
  class_img: true
}

function convertCall(name: string, args: ExpressionNode[], scope: LegacyScope, context: LegacyContext): TableNode {
  const own = context.names.get(name)

  if (own?.kind === 'function') {
    return createBlock('table_function', { function: String(own.id) }, convertAll(args, scope, context))
  } else if (TABLE_EXPRESSION_CONFIG.find(name, 'header')) {
    return convertHeaderOf(name, args[0], scope)
  } else if (TABLE_EXPRESSION_CONFIG.find(name, 'accessor')) {
    return createBlock('accessor', { accessor: name }, [convertNode(args[0], scope, context)])
  } else if (name === 'gradient') {
    return convertGradient(args, scope, context)
  } else if (name === 'tracker') {
    return createBlock('tracker', {}, [typeof args[0] === 'string' ? createLiteral('text', args[0]) : convertNode(args[0], scope, context)])
  } else if (name in REORDERED_CALLS) {
    return convertReorderedCall(name as ReorderedCall, convertAll(args, scope, context))
  }

  return isCallBlock(name) ? convertCallBlock(name, args, scope, context) : null
}

function convertReorderedCall(name: ReorderedCall, args: TableNode[]): TableNode {
  function argument(index: number) {
    return args[index] ?? null
  }

  switch (name) {
    case 'at':
      return createBlock('at', {}, [shift(argument(1), 'add'), argument(0)])
    case 'indexof':
      return shift(createBlock('indexof', {}, [argument(1), argument(0)]), 'subtract')
    case 'slice':
      return createBlock('slice', {}, [shift(argument(1), 'add'), argument(2), argument(0)])
    case 'makearray':
      return createBlock('makearray', {}, [argument(1), argument(0)])
    case 'dualcolor':
      return createBlock('dualcolor', {}, [argument(1), argument(0), argument(2)])
    case 'truncateString':
      return createBlock('truncate_string', {}, [argument(1), argument(0)])
    case 'img':
    case 'class_img':
      return createBlock(name, {}, [argument(0), argument(1)])
  }
}

function shift(node: TableNode, type: 'add' | 'subtract'): TableNode {
  if (node !== null && !isBlock(node) && node.kind === 'number') {
    return createLiteral('number', Number(node.value) + (type === 'add' ? 1 : -1))
  }

  return createBlock(type, {}, [node, createLiteral('number', 1)])
}

function isCallBlock(name: string): name is BlockId {
  return name in BLOCKS && (BLOCKS[name as BlockId].compile === callBlock || name === 'sort')
}

function convertCallBlock(type: BlockId, args: ExpressionNode[], scope: LegacyScope, context: LegacyContext): TableBlock {
  const block = createBlock(type)
  const loops = getBlockParts(block, context.variables).flatMap(function (part) {
    return part.kind === 'slot' && part.loop ? [part.index] : []
  })

  if (loops.length > 0) {
    block.options.name = getFreeLocalName(
      scope.loops.map(function (loop) {
        return loop.options.name ?? ''
      })
    )
  }

  const inner: LegacyScope = {
    ...scope,
    loops: [...scope.loops, block]
  }

  const items = BLOCKS[type].family === 'aggregate' && args.length > 1 ? [createBlock('array_of', {}, convertAll(args, scope, context))] : null

  const slots =
    items ??
    args.map(function (arg, index) {
      return loops.includes(index) ? convertLoopBody(arg, inner, context) : convertNode(arg, scope, context)
    })

  block.slots = [...slots, ...block.slots.slice(slots.length)]

  return block
}

function convertLoopBody(node: ExpressionNode, scope: LegacyScope, context: LegacyContext): TableNode {
  const own = typeof node === 'string' ? context.names.get(node) : undefined

  if (own?.kind === 'function') {
    return createBlock('table_function', { function: String(own.id) }, [convertSelf(0, scope)])
  }

  return convertNode(node, scope, context)
}

function convertGradient(args: ExpressionNode[], scope: LegacyScope, context: LegacyContext): TableNode {
  const stops = args[0]
  if (typeof stops !== 'object' || stops === null || stops.op !== '__object') return null

  return createBlock('gradient', {}, [
    convertNode(args[1], scope, context),
    ...(stops.args as LegacyEntry[]).flatMap(function (entry) {
      return [convertNode(entry.key, scope, context), convertNode(entry.val, scope, context)]
    })
  ])
}

function createLocal(loop: TableBlock) {
  return createBlock('local', { local: loop.id, name: loop.options.name ?? '' })
}

function convertSelf(depth: number, scope: LegacyScope): TableNode {
  const position = scope.loops.length - 1 - depth

  if (position >= 0) {
    return createLocal(scope.loops[position])
  }

  return position === -1 && scope.cell ? createBlock('this') : null
}

function convertHeaderOf(header: string, node: ExpressionNode, scope: LegacyScope): TableNode {
  if (typeof node !== 'string') return null

  if (ENTITIES.includes(node)) {
    return createBlock('header_of', { header, entity: node })
  }

  const self = node.match(/^(\.*)this$/)
  const position = self ? scope.loops.length - 1 - self[1].length : -1
  if (position < 0) return null

  const loop = scope.loops[position]

  return createBlock('header_of', { header, entity: loop.id, name: loop.options.name ?? '' })
}

function convertName(name: string, scope: LegacyScope, context: LegacyContext): TableNode {
  const part = name.match(/^~(\d+)$/)
  if (part) {
    return convertNode(scope.expression.subexpressions[Number(part[1])] ?? null, scope, context)
  }

  const self = name.match(/^(\.*)this$/)
  if (self) {
    return convertSelf(self[1].length, scope)
  }

  const config = TABLE_EXPRESSION_CONFIG.get(name)
  if (config?.type === 'function') {
    return config.meta === 'value' ? convertCall(name, ['this'], scope, context) : null
  } else if (config) {
    return convertConfigName(name, config.type, scope)
  }

  const parameter = scope.parameters.indexOf(name)
  if (parameter !== -1) {
    return createBlock('parameter', { parameter: String(parameter) })
  }

  const own = context.names.get(name)
  if (own && own.kind !== 'function') {
    return createBlock('table_variable', { variable: String(own.id) })
  }

  return context.constants.has(name) ? convertConstant(name, context.constants.get(name)) : null
}

function convertConfigName(name: string, type: string, scope: LegacyScope): TableNode {
  const loop = scope.loops.at(-1)

  switch (type) {
    case 'header':
      return loop ? createBlock('header_of', { header: name, entity: loop.id, name: loop.options.name ?? '' }) : createBlock('header', { header: name })
    case 'accessor':
      return createBlock('accessor', { accessor: name }, [convertSelf(0, scope)])
    case 'enumeration':
      return createBlock('enumeration', { enumeration: name })
    case 'variable':
      return convertVariable(name)
  }

  return null
}

function convertVariable(name: string): TableNode {
  switch (name) {
    case 'row_index':
    case 'loop_index':
    case 'index':
      return shift(createBlock(name), 'subtract')
    case 'change':
    case 'item':
      return createBlock(name)
  }

  const block = createBlock('variable', { variable: name })
  const known = getMenuOptions(block, 'variable', {
    variables: [],
    parameters: null,
    tableType: null,
    table: false
  }).some(function (option) {
    return option.value === name
  })

  return known ? block : null
}

function convertConstant(name: string, value: unknown): TableNode {
  if (typeof value === 'number') {
    return createLiteral('number', value)
  } else if (typeof value !== 'string') {
    return null
  } else if (value === Constants.DEFAULT_CONSTANTS_VALUES.get(name) && value !== '' && isNaN(Number(value))) {
    return createBlock('constant', { constant: name.slice(1) })
  }

  return convertConstantText(value)
}

function toHexColor(value: unknown) {
  const color = getCSSColor(value)

  return color ? parseColor(color) || color : ''
}

function convertConstantText(value: string): TableNode {
  const color = toHexColor(value)

  if ((value.startsWith('#') || /^([\da-f]{6}|[\da-f]{8})$/i.test(value)) && color) {
    return createLiteral('color', color)
  } else if (value.trim() !== '' && !isNaN(Number(value))) {
    return createLiteral('number', Number(value))
  } else if (COLOR_MAP.has(value) && color) {
    return createLiteral('color', color)
  }

  return createLiteral('text', value)
}
