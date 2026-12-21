import { TABLE_EXPRESSION_CONFIG } from '~/script/expression-config'
import { createBlockExpression, getHeaderName, isRowIndex } from './block-expression'
import { createGrid } from './grid'
import type { BlockExpression, TableBorders, TableChange, TableColumn, TableConfiguration, TableContent, TableElement, TableFormat, TableLayer, TablePart, TableSection, TableSettings, TableSlotContent, TableSlotKind, TableStyleValue, TableTextStyle, TableType } from './types'

export function createStyleValue<TValue>(value: TValue): TableStyleValue<TValue> {
  return {
    value,
    expression: createBlockExpression(),
    dynamic: false
  }
}

export function createTextStyle(): TableTextStyle {
  return {
    foreground: createStyleValue<string | null>(null),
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
    text: createStyleValue(''),
    image: createStyleValue<string | null>(null),
    width: null,
    height: null,
    style: createTextStyle(),
    format: createStyleValue<TableFormat | null>(null),
    change: createChange()
  }
}

export function showsValue(content: TableSlotContent) {
  return content.kind === 'value' || (content.kind === 'text' && content.text.dynamic)
}

export function createPart(kind: TableSlotKind = 'value'): TablePart {
  return {
    layout: createGrid(createSlotContent(kind)),
    background: createStyleValue<string | null>(null),
    wrap: 'grow'
  }
}

export function createChange(): TableChange {
  return {
    shown: false,
    format: createStyleValue<TableFormat | null>(null),
    position: 'inline',
    brackets: false,
    inverted: null,
    showZero: false,
    background: createStyleValue<string | null>(null),
    style: createTextStyle()
  }
}

export function createColumn(id: number, name = '', value = createBlockExpression()): TableColumn {
  return {
    id,
    value,
    name: createStyleValue(name),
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

export function createLayer(): TableLayer {
  return {
    ...createTextStyle(),
    background: createStyleValue<string | null>(null),
    rowHeight: createStyleValue<number | null>(null),
    borders: createBorders()
  }
}

export function createSettings(): TableSettings {
  const table = createLayer()
  const headers = createLayer()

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

  headers.borders.bottom = {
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
    widths: 'grow',
    stickyHeaders: false,
    table,
    cells: createLayer(),
    sections: createLayer(),
    headers
  }
}

export function createTableContent(): TableContent {
  return {
    type: 'table',
    sections: [createSection(1)],
    settings: createSettings()
  }
}

export function createConfiguration(type: TableType, name = '', description = ''): TableConfiguration {
  return {
    type,
    name,
    description,
    variables: [],
    layout: createGrid<TableElement>(createTableContent())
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
