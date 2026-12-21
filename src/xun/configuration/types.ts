import type { HeaderFamily } from '~/script/expression-config'
import type { BlockId, BlockMenuName, BlockOptions } from './definitions/types'

export type GridTrackSize = 'fit' | 'fill' | 'fixed'

export type GridTrack = {
  size: GridTrackSize
  pixels: number | null
}

export type GridAxis = 'column' | 'row'

export type GridSide = 'left' | 'right' | 'top' | 'bottom'

export type GridSlot<TContent> = {
  id: number
  column: number
  row: number
  columns: number
  rows: number
  content: TContent
}

/**
 * Every place of the grid is covered by exactly one slot
 */
export type Grid<TContent> = {
  columns: GridTrack[]
  rows: GridTrack[]
  columnGap: number
  rowGap: number
  slots: GridSlot<TContent>[]
}

export type TableLiteral = {
  kind: 'number' | 'text' | 'color' | 'boolean'
  value: number | string | boolean
}

export type TableBlock = {
  id: string
  type: BlockId
  options: BlockOptions
  slots: TableNode[]
}

export type TableNode = TableBlock | TableLiteral | null

export type TableLooseBlock = {
  x: number
  y: number
  block: TableBlock
}

export type BlockExpression = {
  root: TableNode
  loose: TableLooseBlock[]
}

export type BlockValueType = 'number' | 'text' | 'boolean' | 'color' | 'image' | 'array' | 'object' | 'any'

export type BlockCategory = 'literal' | 'local' | 'data' | 'cell' | 'variable' | 'math' | 'condition' | 'branch' | 'text' | 'color' | 'array' | 'other'

export type BlockOption = {
  value: string
  label: string
  /**
   * Color shown in front of the label
   */
  color?: string
  /**
   * Topic of a game value, the list groups the choices under it
   */
  family?: HeaderFamily
}

export type BlockPart =
  | {
      kind: 'word'
      text: string
    }
  | {
      kind: 'menu'
      name: BlockMenuName
      group: number | null
    }
  | {
      kind: 'slot'
      index: number
      group: number | null
      accepts: BlockValueType[]
      label: string
      loop: boolean
      named: boolean
      optional: boolean
    }
  | {
      kind: 'name'
      label: string
    }
  | {
      kind: 'add'
    }

export type BlockExpressionScope = {
  player: boolean
  value: boolean
  repeat: boolean
  change: boolean
  players: boolean
  unfiltered: boolean
  parameters: string[] | null
  /**
   * Slot whose own value and change the expression reads, null when it reads the column's value
   */
  slot: TableSlotItem | null
}

export type TableStyleValue<TValue> = {
  value: TValue
  expression: BlockExpression
  dynamic: boolean
}

export type TableHorizontal = 'left' | 'center' | 'right'

export type TableVertical = 'top' | 'middle' | 'bottom'

export type TableAlignment = {
  horizontal: TableHorizontal | null
  vertical: TableVertical | null
}

export type TableSides = {
  top: number | null
  right: number | null
  bottom: number | null
  left: number | null
}

export type TableWeight = 'regular' | 'bold'

export type TableSlant = 'upright' | 'italic'

export type TableTextStyle = {
  foreground: TableStyleValue<string | null>
  font: string | null
  fontSize: number | null
  weight: TableWeight | null
  slant: TableSlant | null
  alignment: TableAlignment
  padding: TableSides
}

export type TableLineWidth = 'none' | 'thin' | 'thick'

export type TableLine = {
  width: TableLineWidth
  color: string
}

export type TableEdge = 'top' | 'right' | 'bottom' | 'left' | 'rows' | 'columns'

export type TableBorders = Record<TableEdge, TableLine | null>

export type TableFormat = 'number' | 'fnumber' | 'nnumber' | 'exponential_number' | 'boolean' | 'date' | 'time' | 'datetime' | 'duration' | 'weekday' | 'image'

export type TableSlotKind = 'value' | 'text' | 'image'

export type TableSlotContent = {
  kind: TableSlotKind
  text: TableStyleValue<string>
  image: TableStyleValue<string | null>
  width: number | null
  height: number | null
  style: TableTextStyle
  /**
   * Only used while the slot shows a value
   */
  format: TableStyleValue<TableFormat | null>
  /**
   * Only used while the slot shows a value
   */
  change: TableChange
}

export type TableWrap = 'grow' | 'wrap' | 'cut'

export type TablePart = {
  layout: Grid<TableSlotContent>
  background: TableStyleValue<string | null>
  wrap: TableWrap
}

export type TableRepeatMode = 'off' | 'each' | 'split'

export type TableRepeat = {
  mode: TableRepeatMode
  items: BlockExpression
  heading: BlockExpression
  count: number
}

export type TableChangePosition = 'inline' | 'below'

export type TableChange = {
  shown: boolean
  format: TableStyleValue<TableFormat | null>
  position: TableChangePosition
  brackets: boolean
  /**
   * Null while the column follows its game value
   */
  inverted: boolean | null
  showZero: boolean
  background: TableStyleValue<string | null>
  style: TableTextStyle
}

export type TableColumn = {
  id: number
  value: BlockExpression
  name: TableStyleValue<string>
  sort: BlockExpression
  condition: BlockExpression
  repeat: TableRepeat
  width: number | null
  cells: TablePart
  /**
   * Cells shown in place of the cells while the value of the column is empty
   */
  empty: TablePart & {
    shown: boolean
  }
  heading: TablePart
  borders: TableBorders
}

export type TableSection = {
  id: number
  name: string
  sort: BlockExpression
  heading: TablePart
  borders: TableBorders
  columns: TableColumn[]
}

export type TableLayer = TableTextStyle & {
  background: TableStyleValue<string | null>
  rowHeight: TableStyleValue<number | null>
  borders: TableBorders
}

export type TableVariableKind = 'player' | 'table' | 'all' | 'constant' | 'function'

export type TableVariable = {
  id: number
  kind: TableVariableKind
  name: string
  parameters: string[]
  expression: BlockExpression
}

export type TableSortTarget = 'column' | 'section' | 'expression'

export type TableSortLevel = {
  id: number
  target: TableSortTarget
  targetId: number | null
  expression: BlockExpression
  descending: boolean
}

export type TableRows = {
  sort: TableSortLevel[]
  entityFilter: BlockExpression
  limit: number | null
  entityReferenceFilter: BlockExpression
}

export type TableWidthPolicy = 'grow' | 'fixed'

export type TableSettings = {
  rows: TableRows
  widths: TableWidthPolicy
  stickyHeaders: boolean
  table: TableLayer
  cells: TableLayer
  headers: TableLayer
  sections: TableLayer
}

export type TableType = 'guild' | 'player' | 'players' | 'guilds'

/**
 * Sections and columns share one row of ids
 */
export type TableContent = {
  type: 'table'
  sections: TableSection[]
  settings: TableSettings
}

/**
 * One piece of the layout
 */
export type TableElement = TableContent

export type TableConfiguration = {
  /**
   * Page the configuration is for, decides what the rows are
   */
  type: TableType
  name: string
  description: string
  /**
   * Shared by every element of the layout
   */
  variables: TableVariable[]
  layout: Grid<TableElement>
}

export type TableItem = {
  type: 'column' | 'section'
  id: number
}

export type TableCellPart = 'cells' | 'empty'

export type TablePartItem = {
  type: TableCellPart | 'heading' | 'section'
  id: number
}

export type TableSlotItem = {
  part: TableCellPart
  id: number
}
