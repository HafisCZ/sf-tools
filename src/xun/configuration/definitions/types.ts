import type { BlockCategory, BlockExpressionScope, BlockMenuOption, BlockValueType, TableBlock, TableNode, TableType, TableVariable } from '~/xun/configuration/types'
import type { PRECEDENCE } from './templates'

export type DataBlockId = 'header' | 'header_of' | 'accessor' | 'variable' | 'enumeration'

export type CellBlockId = 'this' | 'change' | 'item' | 'index' | 'row_index'

export type VariableBlockId = 'table_variable' | 'table_function' | 'parameter' | 'let'

export type LocalBlockId = 'local'

export type ArithmeticBlockId = 'add' | 'subtract' | 'multiply' | 'divide' | 'divide_integer' | 'modulo' | 'power'

export type ConversionBlockId = 'round' | 'ceil' | 'floor' | 'trunc' | 'abs' | 'negate' | 'sqrt' | 'exp' | 'get_day'

export type AggregateBlockId = 'average' | 'sum' | 'min' | 'max' | 'len'

export type CostBlockId = 'statcost' | 'statsum' | 'expneeded'

export type TimeUnitBlockId = 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks'

export type MathBlockId = ArithmeticBlockId | ConversionBlockId | AggregateBlockId | CostBlockId | TimeUnitBlockId | 'number' | 'range' | 'each' | 'decimals' | 'clamp' | 'difference' | 'random'

export type ComparisonBlockId = 'equal' | 'not_equal' | 'greater' | 'greater_equal' | 'lower' | 'lower_equal' | 'like'

export type LogicBlockId = 'and' | 'or'

export type InclusionBlockId = 'includes' | 'excludes'

export type QuantifierBlockId = 'some' | 'all'

export type ConditionBlockId = ComparisonBlockId | LogicBlockId | InclusionBlockId | QuantifierBlockId | 'not' | 'presence'

export type BranchBlockId = 'if'

export type FormatterBlockId = 'date' | 'time' | 'datetime' | 'duration' | 'weekday' | 'nnumber' | 'fnumber' | 'small' | 'stringify' | 'sign'

export type DecimalFormatterBlockId = 'fixed' | 'enumber'

export type ImageBlockId = 'class_img' | 'img'

export type TextBlockId = FormatterBlockId | DecimalFormatterBlockId | ImageBlockId | 'concat' | 'truncate_string' | 'format' | 'join'

export type ColorModelBlockId = 'rgb' | 'rgba' | 'hsl'

export type ColorBlockId = ColorModelBlockId | 'constant' | 'gradient' | 'dualcolor' | 'lingradient'

export type ArrayChangeBlockId = 'distinct' | 'flatten' | 'array'

export type ArrayBlockId = ArrayChangeBlockId | 'array_of' | 'map' | 'filter' | 'loop_index' | 'sort' | 'makearray' | 'makesequence' | 'at' | 'indexof' | 'slice'

export type OtherBlockId = 'now' | 'property' | 'object' | 'tracker' | 'log'

export type BlockId = LocalBlockId | DataBlockId | CellBlockId | VariableBlockId | MathBlockId | ConditionBlockId | BranchBlockId | TextBlockId | ColorBlockId | ArrayBlockId | OtherBlockId

export type BlockFamily = 'arithmetic' | 'conversion' | 'aggregate' | 'cost' | 'time_unit' | 'comparison' | 'logic' | 'inclusion' | 'quantifier' | 'formatter' | 'decimal_formatter' | 'image' | 'color_model' | 'array_change'

export type BlockOptionMenuName = 'header' | 'entity' | 'accessor' | 'variable' | 'enumeration' | 'constant' | 'function' | 'parameter' | 'local' | 'order'

/**
 * The type menu swaps the block for another of its family instead of setting an option
 */
export type BlockMenuName = BlockOptionMenuName | 'type'

export type BlockOptionName = BlockOptionMenuName | 'name'

export type BlockOptions = Partial<Record<BlockOptionName, string>>

export type BlockReads = 'cell' | 'loop' | 'row'

export type BlockWordTemplate = {
  kind: 'word'
  word: string
  /**
   * Word used from the second group on
   */
  laterWord: string | null
}

export type BlockMenuTemplate = {
  kind: 'menu'
  name: BlockMenuName
  /**
   * Label when the menu is a line of its own
   */
  label: string | null
}

/**
 * The function gets the number of the group, counted from 1
 */
export type BlockSlotLabel = string | ((number: number) => string)

export type BlockSlotTemplate = {
  kind: 'slot'
  accepts: BlockValueType[]
  label: BlockSlotLabel
  /**
   * Label used from the second group on
   */
  laterLabel: string | null
  loop: boolean
  /**
   * The block's local name can be used inside this slot
   */
  hasLocal: boolean
  optional: boolean
}

export type BlockNameTemplate = {
  kind: 'name'
  label: string
}

export type BlockGroupsTemplate = {
  kind: 'groups'
}

export type BlockTemplate = BlockWordTemplate | BlockMenuTemplate | BlockSlotTemplate | BlockNameTemplate | BlockGroupsTemplate

export type BlockMenuContext = {
  variables: TableVariable[]
  parameters: string[] | null
  tableType: TableType | null
  /**
   * The formula runs once for the whole table, so plain values read the guild or player the table is about
   */
  table: boolean
}

export type BlockTypeContext = {
  variables: TableVariable[]
  getType: (node: TableNode, variables: TableVariable[]) => BlockValueType
}

export type BlockCompileContext = {
  variables: TableVariable[]
  depth: number
}

export type BlockScriptContext = {
  variables: TableVariable[]
  parameters: string[] | null
  depth: number
  groups: number
  groupStart: number
}

export type BlockPlace = {
  scope: BlockExpressionScope
  inList: boolean
}

export type ScriptPrecedence = (typeof PRECEDENCE)[keyof typeof PRECEDENCE]

export type ScriptOperator = {
  symbol: string
  precedence: ScriptPrecedence
  inner: ScriptPrecedence
}

/**
 * %0 is slot 0 minus one, scripts count from 0
 */
export type ScriptTemplate = {
  text: string
  precedence: ScriptPrecedence
  slots?: ScriptPrecedence[]
}

export type BlockMenu = {
  options: (block: TableBlock, context: BlockMenuContext) => BlockMenuOption[]
  /**
   * Every option is its own piece in the pick list, like Level and Album
   */
  pieces?: boolean
  /**
   * Can also pick a name given further up, like a loop's item
   */
  locals?: boolean
  /**
   * Option the pick list piece starts with
   */
  initial?: (tableType: TableType) => string
}

export type BlockGroup = {
  parts: BlockTemplate[]
  between?: BlockTemplate[]
  /**
   * Text of the plus button
   */
  addLabel: string
  initial: number
  minimum: number
}

export type BlockForm = {
  /**
   * Always lines, even when it fits on one
   */
  always?: boolean
  /**
   * Own title, otherwise the first dropdown is the title
   */
  title?: boolean
  /**
   * Lines in another order than the parts
   */
  order?: number[]
}

export type BlockDefinition = {
  /**
   * Name in the pick list and above the lines
   */
  title?: string
  /**
   * Shown inside the piece in place of the title
   */
  symbol?: string
  /**
   * Pieces of one family swap into each other from the title
   */
  family?: BlockFamily
  /**
   * Name a column gets when it shows just this piece, in place of its label
   */
  alias?: string
  /**
   * Value type the block gives
   */
  output: BlockValueType | ((block: TableBlock, context: BlockTypeContext) => BlockValueType)
  /**
   * What the piece shows, left to right
   */
  parts: BlockTemplate[] | ((block: TableBlock, variables: TableVariable[]) => BlockTemplate[])
  /**
   * Parts added with the plus button, they go where parts has groups()
   */
  group?: BlockGroup
  /**
   * Dropdowns the parts use, by name
   */
  menus?: Partial<Record<BlockOptionMenuName, BlockMenu>>
  /**
   * Look when the piece breaks into lines
   */
  form?: BlockForm
  /**
   * Listed in the pick list only when this is true
   */
  available?: (place: BlockPlace) => boolean
  /**
   * Taken from around the expression, decides Save as variable / function
   */
  reads?: BlockReads | ((block: TableBlock) => BlockReads | undefined)
  /**
   * Expression text the block becomes
   */
  compile: (args: string[], block: TableBlock, context: BlockCompileContext) => string
  /**
   * Script text in the sidebar, when it is not the compiled text
   */
  script?: (block: TableBlock, context: BlockScriptContext) => ScriptTemplate
}

export type BlockCategoryDefinition = {
  id: BlockCategory
  title: string
  /**
   * Tint of its pieces, null for typed values
   */
  color: string | null
  blocks: Partial<Record<BlockId, BlockDefinition>>
}
