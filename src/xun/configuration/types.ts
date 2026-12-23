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

export type BlockMenuOption = {
  value: string
  label: string
  /**
   * Color shown in front of the label
   */
  color?: string
  /**
   * Family of a game value, the list groups the choices under it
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
      label: string | null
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
      hasLocal: boolean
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
  /**
   * Runs once per row, with the row's entity as current
   */
  row: boolean
  value: boolean
  repeat: boolean
  change: boolean
  /**
   * Runs once for the whole table, with its rows as this
   */
  table: boolean
  unfiltered: boolean
  parameters: string[] | null
  /**
   * Slot whose own value and change the expression reads, null when it reads the column's value
   */
  slot: TableSlotItem | null
}

export type TableDynamicValue<TValue> = {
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
  foreground: TableDynamicValue<string | null>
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
  text: TableDynamicValue<string>
  image: TableDynamicValue<string | null>
  /**
   * How an image takes its place: its own width and height, the whole image inside the place, or the place filled and the rest cut off
   */
  fit: 'size' | 'contain' | 'cover'
  width: number | null
  height: number | null
  style: TableTextStyle
  /**
   * Only used while the slot shows a value
   */
  format: TableDynamicValue<TableFormat | null>
  /**
   * Only used while the slot shows a value
   */
  change: TableChange
}

export type TableWrap = 'grow' | 'wrap' | 'cut'

export type TablePart = {
  layout: Grid<TableSlotContent>
  background: TableDynamicValue<string | null>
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
  format: TableDynamicValue<TableFormat | null>
  position: TableChangePosition
  brackets: boolean
  /**
   * Null while the column follows its game value
   */
  inverted: boolean | null
  showZero: boolean
  background: TableDynamicValue<string | null>
  style: TableTextStyle
}

export type TableColumn = {
  id: number
  value: BlockExpression
  name: TableDynamicValue<string>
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
  background: TableDynamicValue<string | null>
  rowHeight: TableDynamicValue<number | null>
  borders: TableBorders
}

export type TableVariableKind = 'row' | 'table' | 'all' | 'constant' | 'function'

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

export type TableRowSettings = {
  sort: TableSortLevel[]
  entityFilter: BlockExpression
  limit: number | null
  entityReferenceFilter: BlockExpression
}

export type TableWidthPolicy = 'grow' | 'fixed'

/**
 * Row of the table with its own layer in the settings
 */
export type TableRowKind = 'cells' | 'headings' | 'sections'

export type TableSettings = {
  rows: TableRowSettings
  widthPolicy: TableWidthPolicy
  stickyHeadings: boolean
  table: TableLayer
  cells: TableLayer
  headings: TableLayer
  sections: TableLayer
}

export type TableType = 'guild' | 'player' | 'players' | 'guilds'

export type TableSummaryCalculation = 'nothing' | 'sum' | 'average' | 'lowest' | 'highest' | 'median' | 'count'

export type TableSummaryShows = TableSummaryCalculation | 'row' | 'text' | 'name' | 'formula'

export type TableSummaryPlace = 'below' | 'above'

/**
 * Cell of a summary row that differs from the row
 */
export type TableSummaryCell = {
  /**
   * Column the cell sits under
   */
  columnId: number
  shows: TableSummaryShows
  text: string
  formula: BlockExpression
  /**
   * Format of the result, the format of the column's value when not set
   */
  format: TableDynamicValue<TableFormat | null>
  style: TableTextStyle
  background: TableDynamicValue<string | null>
}

/**
 * Row under or above the rows of the table, one result per column
 */
export type TableSummary = {
  id: number
  name: TableDynamicValue<string>
  /**
   * Column whose cell shows the name of the row
   */
  nameColumnId: number | null
  /**
   * What every cell shows unless the cell says otherwise
   */
  calculation: TableSummaryCalculation
  place: TableSummaryPlace
  cells: TableSummaryCell[]
  layer: TableLayer
}

/**
 * Sections, columns and summary rows of every table share one row of ids
 */
export type TableContent = {
  type: 'table'
  id: number
  /**
   * Row of the page grid the table fills, across every column
   */
  row: number
  sections: TableSection[]
  settings: TableSettings
  summaries: TableSummary[]
}

export type GridArea = {
  /**
   * First column and row, counted from 0
   */
  column: number
  row: number
  columns: number
  rows: number
}

/**
 * Something drawn on the page grid, it shows a text or an image like a slot of a cell
 */
export type TableBox = TableSlotContent &
  GridArea & {
    type: 'box'
    id: number
    background: TableDynamicValue<string | null>
    /**
     * Only the top, right, bottom and left lines are used
     */
    borders: TableBorders
    /**
     * The box is left out while this is false
     */
    condition: BlockExpression
  }

/**
 * Row of the page grid as the editor shows it
 */
export type PageGridRow = {
  /**
   * Row of the page, for a spare row the place a new row would go
   */
  row: number
  /**
   * Shown only while editing, drawing in it adds the row
   */
  spare: boolean
  table: boolean
}

/**
 * The page is one grid, its boxes and tables share one row of ids
 */
export type TablePage = {
  /**
   * Width of every column as a share of the page, the page is as wide as its tables
   */
  columns: number[]
  /**
   * Height of every row in pixels, the row of a table grows with the table instead
   */
  rows: number[]
  /**
   * Painted in this order, the last one on top
   */
  boxes: TableBox[]
  tables: TableContent[]
  background: TableDynamicValue<string | null>
  padding: TableSides
  columnGap: number
  rowGap: number
  /**
   * Height of the rows added later
   */
  newRowHeight: number
}

export type TableConfiguration = {
  /**
   * Page the configuration is for, decides what the rows are
   */
  type: TableType
  name: string
  description: string
  /**
   * Shared by every table and box of the page
   */
  variables: TableVariable[]
  page: TablePage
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
