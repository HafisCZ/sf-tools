import { TABLE_EXPRESSION_CONFIG } from '~/script/expression-config'
import { createBlockExpression, getHeaderName, isRowIndex } from './block-expression'
import { createGrid } from './grid'
import type {
  BlockExpression,
  TableBorders,
  TableChange,
  TableColumn,
  TableConfiguration,
  TableContent,
  TableBox,
  TableFormat,
  TableLayer,
  TablePage,
  TablePart,
  TableSection,
  TableSettings,
  TableSides,
  TableSlotContent,
  TableSlotKind,
  TableDynamicValue,
  TableSummary,
  TableSummaryCell,
  TableTextStyle,
  TableType
} from './types'

export function createDynamicValue<TValue>(value: TValue): TableDynamicValue<TValue> {
  return {
    value,
    expression: createBlockExpression(),
    dynamic: false
  }
}

export function createTextStyle(): TableTextStyle {
  return {
    foreground: createDynamicValue<string | null>(null),
    font: null,
    fontSize: null,
    weight: null,
    slant: null,
    alignment: {
      horizontal: null,
      vertical: null
    },
    padding: {
      top: null,
      right: null,
      bottom: null,
      left: null
    }
  }
}

export function createBorders(): TableBorders {
  return {
    top: null,
    right: null,
    bottom: null,
    left: null,
    rows: null,
    columns: null
  }
}

export function createSlotContent(kind: TableSlotKind = 'text'): TableSlotContent {
  return {
    kind,
    text: createDynamicValue(''),
    image: createDynamicValue<string | null>(null),
    fit: 'size',
    width: null,
    height: null,
    style: createTextStyle(),
    format: createDynamicValue<TableFormat | null>(null),
    change: createChange()
  }
}

export function showsValue(content: TableSlotContent) {
  return content.kind === 'value' || (content.kind === 'text' && content.text.dynamic)
}

export function showsImage(content: TableSlotContent, columnValue?: BlockExpression) {
  if (content.kind === 'image') return true
  if (!showsValue(content) || content.format.dynamic) return false
  if (content.format.value !== null) return content.format.value === 'image'

  const expression = content.kind === 'text' ? content.text.expression : columnValue

  return !!expression && getHeaderMapping(expression)?.format === 'image'
}

function createPart(kind: TableSlotKind = 'value'): TablePart {
  return {
    layout: createGrid(createSlotContent(kind)),
    background: createDynamicValue<string | null>(null),
    wrap: 'grow'
  }
}

function createChange(): TableChange {
  return {
    shown: false,
    format: createDynamicValue<TableFormat | null>(null),
    position: 'inline',
    brackets: false,
    inverted: null,
    showZero: false,
    background: createDynamicValue<string | null>(null),
    style: createTextStyle()
  }
}

export function createColumn(id: number, name = '', value = createBlockExpression()): TableColumn {
  return {
    id,
    value,
    name: createDynamicValue(name),
    sort: createBlockExpression(),
    condition: createBlockExpression(),
    repeat: {
      mode: 'off',
      items: createBlockExpression(),
      heading: createBlockExpression(),
      count: 2
    },
    width: null,
    cells: createPart(),
    empty: {
      ...createPart('text'),
      shown: false
    },
    heading: createPart(),
    borders: createBorders()
  }
}

export function createSection(id: number, name = ''): TableSection {
  return {
    id,
    name,
    sort: createBlockExpression(),
    heading: createPart(),
    borders: createBorders(),
    columns: []
  }
}

function createLayer(): TableLayer {
  return {
    ...createTextStyle(),
    background: createDynamicValue<string | null>(null),
    rowHeight: createDynamicValue<number | null>(null),
    borders: createBorders()
  }
}

export function createSettings(): TableSettings {
  const table = createLayer()
  const headings = createLayer()

  table.background.value = '#141414'
  table.foreground.value = '#ffffff'

  table.font = 'Roboto'
  table.fontSize = 18.9
  table.padding.left = 8
  table.padding.right = 8
  table.weight = 'regular'
  table.slant = 'upright'
  table.alignment = {
    horizontal: 'center',
    vertical: 'middle'
  }

  headings.borders.bottom = {
    width: 'thick',
    color: '#ffffff'
  }

  return {
    rows: {
      sort: [],
      entityFilter: createBlockExpression(),
      limit: null,
      entityReferenceFilter: createBlockExpression()
    },
    widthPolicy: 'grow',
    stickyHeadings: false,
    table,
    cells: createLayer(),
    sections: createLayer(),
    headings
  }
}

export function createTableContent(id: number): TableContent {
  return {
    type: 'table',
    id,
    row: 0,
    sections: [createSection(1)],
    settings: createSettings(),
    summaries: []
  }
}

export function createSides(): TableSides {
  return {
    top: null,
    right: null,
    bottom: null,
    left: null
  }
}

export function createBox(id: number): TableBox {
  const content = createSlotContent()

  content.style.padding = {
    top: 0,
    right: 10,
    bottom: 0,
    left: 10
  }

  return {
    ...content,
    type: 'box',
    id,
    column: 0,
    row: 0,
    columns: 1,
    rows: 1,
    background: createDynamicValue<string | null>(null),
    borders: createBorders(),
    condition: createBlockExpression()
  }
}

const NEW_ROW_HEIGHT = 32

export function createPage(content: TableContent): TablePage {
  return {
    columns: Array.from({ length: 12 }, () => 1),
    rows: [NEW_ROW_HEIGHT],
    boxes: [],
    tables: [
      {
        ...content,
        row: 0
      }
    ],
    background: createDynamicValue<string | null>(null),
    padding: createSides(),
    columnGap: 8,
    rowGap: 8,
    newRowHeight: NEW_ROW_HEIGHT
  }
}

export function createSummaryCell(columnId: number): TableSummaryCell {
  return {
    columnId,
    shows: 'row',
    text: '',
    formula: createBlockExpression(),
    format: createDynamicValue<TableFormat | null>(null),
    style: createTextStyle(),
    background: createDynamicValue<string | null>(null)
  }
}

export function createSummary(id: number): TableSummary {
  const layer = createLayer()

  layer.weight = 'bold'

  return {
    id,
    name: createDynamicValue(''),
    nameColumnId: null,
    calculation: 'nothing',
    place: 'below',
    cells: [],
    layer
  }
}

export function createConfiguration(type: TableType, name = '', description = ''): TableConfiguration {
  return {
    type,
    name,
    description,
    variables: [],
    page: createPage(createTableContent(1))
  }
}

export function getHeaderMapping(expression: BlockExpression) {
  const config = TABLE_EXPRESSION_CONFIG.find(getHeaderName(expression) ?? '', 'header')

  return config && !config.data.disabled ? config.data : undefined
}

export function getDefaultWidth(value: BlockExpression, name: string) {
  if (getHeaderName(value) === 'Name') {
    return 250
  } else if (isRowIndex(value)) {
    return 50
  }

  return getHeaderMapping(value)?.width ?? Math.max(100, name.length * 12)
}
