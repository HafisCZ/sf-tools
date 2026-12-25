import { getCSSBackground, getCSSColor, invertColor, parseColor } from '@utils/colors'
import { SignalSource } from '@utils/signals'
import { clamp, escapeHtml } from '@utils/utils'
import { getPictureHtml, renderLazyImages } from '~/playa/pictures'
import { ARG_FORMATTERS } from '~/script/commands'
import { ExpressionCache, ExpressionScope, type Expression, type SegmentedArray } from '~/script/expression'
import { ScriptContainer, type ScriptEntity } from '~/script/script'
import { CellGenerator, type TableArray, type TableEntry } from '~/script/table'
import { getNodeLabel, isBlock } from '~/xun/configuration/blocks'
import { createDynamicValue, getDefaultWidth, getHeaderMapping, showsImage, showsValue } from '~/xun/configuration/defaults'
import { getVariableKey } from '~/xun/configuration/definitions/variables'
import { compileBlockExpression, createBlock, createBlockExpression, createLiteral, isRowIndex } from '~/xun/configuration/block-expression'
import { getTrackTemplate } from '~/xun/configuration/grid'
import { findColumn, findSection, getFirstTable, getTables } from '~/xun/configuration/structure'
import type {
  BlockExpression,
  BlockExpressionScope,
  Grid,
  TableBorders,
  TableChange,
  TableColumn,
  TableConfiguration,
  TableDynamicValue,
  TableFormat,
  TableHorizontal,
  TableItem,
  TableLayer,
  TableLine,
  TableNode,
  TablePartItem,
  TableRowKind,
  TableSection,
  TableSlotContent,
  TableSlotItem,
  TableSortLevel,
  TableSummary,
  TableSummaryCalculation,
  TableSummaryCell,
  TableSummaryPlace,
  TableTextStyle,
  TableVertical,
  TableWrap
} from '~/xun/configuration/types'
import { TableEnvironment } from './environment'

export type GridPreview = {
  html: string
  width: number
}

type TableQueryOrder = {
  /**
   * Value each row is sorted by
   */
  value: (entry: TableEntry) => unknown
  /**
   * Puts the highest value first
   */
  descending: boolean
}

export type TableQuery = {
  /**
   * Sorts the rows instead of the sort levels of the table
   */
  order: TableQueryOrder | null
  /**
   * Shows at most this many rows instead of the limit of the table
   */
  limit: number | null
}

type RepeatValues = {
  item?: unknown
  index: number
}

type EvaluationScope = {
  current?: ScriptEntity
  compare?: ScriptEntity
  value?: unknown
  change?: number
  container?: ScriptContainer
  repeat?: RepeatValues
}

type RepeatItem = {
  value: unknown
  expression?: BlockExpression
  entity?: ScriptEntity
  empty?: boolean
}

export type ShownColumn = {
  section: TableSection
  column: TableColumn | null
  value?: BlockExpression
  item?: BlockExpression
  container?: ScriptContainer
  copy: number
  name: string
  repeat?: RepeatValues
  dimmed: boolean
  start: number
  span: number
  /**
   * Evaluates the column on the compared scan too, while a slot of it shows its change
   */
  compares: boolean
}

type EvaluatedCell = {
  empty: boolean
  scope: EvaluationScope
  /**
   * Scope of the compared scan, only made while the column compares
   */
  compareScope?: EvaluationScope
}

type RenderedSlot = {
  html: string
  image: boolean
  scope: EvaluationScope
}

export type ClickedSort = {
  key: string
  order: 1 | 2
}

type TableRendererSignals = {
  render: []
}

const EDIT_LINE = '1px dashed rgba(255, 255, 255, 0.15)'

const ROW_BATCH = 50

const EDITOR_ROW_LIMIT = 10

function toBackground(result: unknown) {
  return getCSSBackground(result) || undefined
}

function toColor(result: unknown) {
  return getCSSColor(result) || undefined
}

function toLink(result: unknown) {
  return typeof result === 'string' || typeof result === 'number' ? String(result) || undefined : undefined
}

function toSize(result: unknown) {
  return Number(result) > 0 ? Number(result) : undefined
}

function first<TValue>(values: (TValue | null)[]) {
  return values.find((value) => value !== null) ?? undefined
}

function round(value: number) {
  return Math.round(value * 100) / 100
}

function getAlignment(styles: TableTextStyle[]) {
  const horizontal: TableHorizontal = first(styles.map((style) => style.alignment.horizontal)) ?? 'center'
  const vertical: TableVertical = first(styles.map((style) => style.alignment.vertical)) ?? 'middle'

  return {
    horizontal,
    vertical
  }
}

function getPadding(styles: TableTextStyle[], side: keyof TableTextStyle['padding']) {
  return first(styles.map((style) => style.padding[side]))
}

function showsChange(column: TableColumn) {
  return [column.cells, column.empty].some((part) => part.layout.slots.some((slot) => showsValue(slot.content) && slot.content.change.shown))
}

function isEmptySortValue(value: unknown) {
  return value == undefined || value === '' || (typeof value === 'number' && isNaN(value))
}

function compareSortValues(a: unknown, b: unknown, descending: boolean) {
  const emptyA = isEmptySortValue(a)
  const emptyB = isEmptySortValue(b)

  if (emptyA || emptyB) {
    return emptyA === emptyB ? 0 : emptyA ? 1 : -1
  }

  const order = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true })

  return descending ? -order : order
}

export function orderEntries(entries: TableEntry[], order: TableQueryOrder) {
  const keys = entries.map((entry) => order.value(entry))
  const indexes = entries.map((_, index) => index)

  indexes.sort((a, b) => compareSortValues(keys[a], keys[b], order.descending) || a - b)

  return indexes.map((index) => entries[index])
}

function compareClicked(a: unknown, b: unknown, order: 1 | 2, flip: boolean) {
  const emptyA = isEmptySortValue(a)
  const emptyB = isEmptySortValue(b)

  if (emptyA || emptyB) {
    return emptyA === emptyB ? 0 : emptyA ? 1 : -1
  }

  const natural = typeof a === 'number' && typeof b === 'number' ? b - a : String(a).localeCompare(String(b), undefined, { numeric: true })

  return (order === 1) !== flip ? natural : -natural
}

function fillsSlot(content: TableSlotContent, image: boolean) {
  return image && content.fit !== 'size'
}

function toLine(line: TableLine | null) {
  if (!line) return undefined

  return line.width === 'none' ? null : `${line.width === 'thick' ? 2 : 1}px solid ${line.color}`
}

const SECTION_LINE: TableLine = {
  width: 'thin',
  color: '#ffffff'
}

export class TableRenderer extends SignalSource<TableRendererSignals> {
  tableElement: HTMLTableElement
  shownColumns: ShownColumn[] = []
  shownSections: TableSection[] = []
  rows: TableEntry[] = []

  #host: HTMLElement
  #editing: boolean
  #tableId: number
  #configuration: TableConfiguration
  #data: TableArray | undefined
  /**
   * The data after the compare filter, its compared scans replaced
   */
  #comparedData: TableArray | undefined
  #unfiltered: TableEnvironment | undefined
  #clicked: ClickedSort[] = []
  #query: TableQuery | null = null
  #unlimitedRows: TableEntry[] = []
  #environment: TableEnvironment
  #compiled = new Map<BlockExpression, Expression | null>()
  #slotContainers = new Map<TableSlotContent, Map<BlockExpression, ScriptContainer>>()
  #readsRow = new WeakSet<Expression>()
  #draggedItem: TableItem | null = null
  #drawnRowCount = 0
  #observer: IntersectionObserver | undefined
  #columnValues = new Map<string, unknown[]>()

  constructor(host: HTMLElement, configuration: TableConfiguration, editing: boolean, tableId: number) {
    super()

    this.#host = host
    this.#configuration = configuration
    this.#editing = editing
    this.#tableId = tableId
    this.#environment = new TableEnvironment([])

    this.tableElement = document.createElement('table')
    this.tableElement.className = 'sftools-table'
    this.tableElement.style.position = 'relative'
    this.tableElement.style.whiteSpace = 'nowrap'
    this.tableElement.style.borderCollapse = 'separate'
    this.tableElement.style.borderSpacing = '0'
    this.tableElement.style.width = 'max-content'

    host.replaceChildren(this.tableElement)
  }

  get #table() {
    return getTables(this.#configuration).find((table) => table.id === this.#tableId) ?? getFirstTable(this.#configuration)
  }

  get host() {
    return this.#host
  }

  get clicked() {
    return this.#clicked.map((entry) => ({ ...entry }))
  }

  setConfiguration(configuration: TableConfiguration) {
    this.#configuration = configuration
    this.#clicked = []
  }

  setData(data: TableArray | undefined) {
    this.#data = data
  }

  setQuery(query: TableQuery | null) {
    this.#query = query
  }

  setClicked(clicked: ClickedSort[]) {
    this.#clicked = clicked.map((entry) => ({ ...entry }))
  }

  destroy() {
    this.#observer?.disconnect()
  }

  drawAllRows() {
    while (this.#drawnRowCount < this.#shownRowCount) {
      this.#drawMoreRows()
    }
  }

  render(draggedItem: TableItem | null = null) {
    this.#observer?.disconnect()
    this.#prepareTable(draggedItem)

    const headings = this.#renderHeadings()
    const below = this.#renderSummaries('below')

    this.#drawnRowCount = Math.min(ROW_BATCH, this.#shownRowCount)
    this.tableElement.innerHTML = `<tbody>${headings}${this.#renderSummaries('above')}${this.#renderRows(0, this.#drawnRowCount)}</tbody>${below ? `<tfoot>${below}</tfoot>` : ''}`
    this.tableElement.style.fontFamily = this.#table.settings.table.font ?? ''

    void renderLazyImages(this.tableElement)

    this.applyStickyRows()
    this.#watchLastRow()
    this.emit('render')
  }

  toggleSort(key: string, only: boolean) {
    if (only) {
      this.#clicked = this.#clicked.filter((entry) => entry.key === key)
    }

    const level = this.#clicked.find((entry) => entry.key === key)

    if (level) {
      level.order = level.order === 1 ? 2 : 1
    } else {
      this.#clicked.push({ key, order: 1 })
    }
  }

  removeSort(key: string) {
    this.#clicked = this.#clicked.filter((entry) => entry.key !== key)
  }

  clearSort() {
    this.#clicked = []
  }

  getSortKey(cell: HTMLTableCellElement) {
    const rowIndex = (cell.parentElement as HTMLTableRowElement).rowIndex

    if (rowIndex === 0) {
      const section = this.shownSections[cell.cellIndex]

      return section && section.sort.root !== null ? `section:${section.id}` : undefined
    }

    const shown = this.shownColumns[cell.cellIndex]

    return rowIndex === 1 && shown ? this.#getColumnKey(shown) : undefined
  }

  belongsTo(shown: ShownColumn, item: TableItem | null) {
    if (!item) return false

    return item.type === 'section' ? shown.section.id === item.id : shown.column?.id === item.id
  }

  getVariableValues() {
    const variables = this.#configuration.variables.filter((variable) => variable.kind === 'table' || variable.kind === 'all' || variable.kind === 'constant')

    return Object.fromEntries(
      variables.map((variable) => {
        const key = getVariableKey(variable)

        return [variable.id, variable.kind === 'constant' ? this.#environment.constants.get(key) : this.#environment.variables[key]?.value]
      })
    )
  }

  evaluateNode(node: TableNode, scope: BlockExpressionScope, entry: TableEntry | undefined, columnId: number | undefined) {
    if (!entry || scope.parameters) return undefined

    const expression = createBlockExpression(node)

    if (scope.table && scope.unfiltered) {
      const environment = (this.#unfiltered ??= new TableEnvironment(this.#configuration.variables, this.#comparedData))
      const compiled = this.#compile(expression)

      return environment.evaluate(compiled, this.#createScope(this.#getTableScope(environment), compiled, environment))
    } else if (scope.table) {
      return this.#evaluate(expression, this.#getTableScope())
    }

    const shown = this.shownColumns.find((candidate) => candidate.column?.id === columnId)
    const repeat = scope.repeat ? shown?.repeat : undefined
    if (!scope.row) return this.#evaluate(expression, { repeat })

    if (scope.value && shown) {
      const cell = this.#getCells(shown, entry.current, entry.compare)[0]
      const content = scope.slot && this.#findSlot(shown, scope.slot)

      return this.#evaluate(expression, content ? this.#getSlotScope(content, shown, cell) : cell.scope)
    }

    return this.#evaluate(expression, {
      current: entry.current,
      compare: entry.compare,
      repeat: repeat && shown && this.#getRepeat(shown, entry.current, entry.compare)
    })
  }

  evaluateTable(expression: BlockExpression) {
    return this.#evaluate(expression, this.#getTableScope())
  }

  #getTableScope(environment = this.#environment): EvaluationScope {
    return {
      value: environment.tableArrayCurrent,
      current: environment.subject,
      compare: environment.subjectCompare
    }
  }

  formatTable(value: unknown, format: TableDynamicValue<TableFormat | null>) {
    return this.#formatPlain(value, this.#getFormat(format) ?? undefined)
  }

  renderBoxContent(content: TableSlotContent) {
    return this.#getSlotContent(content, this.#getTableScope(), '')
  }

  getBoxStyle(style: TableTextStyle, background: TableDynamicValue<string | null>, borders: TableBorders) {
    const table = this.#table.settings.table
    const scope = this.#getTableScope()
    const shownBackground = this.#resolveDynamicValue([background], scope, toBackground)
    const foreground = this.#resolveDynamicValue([style.foreground], scope, toColor) ?? (shownBackground ? invertColor(parseColor(shownBackground), true) : undefined) ?? this.#resolveDynamicValue([table.foreground], scope, toColor)
    const font = style.font ?? table.font
    const fontSize = style.fontSize ?? table.fontSize
    const padding = [style.padding.top, style.padding.right, style.padding.bottom, style.padding.left]

    const parts = [
      shownBackground && `background: ${escapeHtml(shownBackground)}`,
      foreground && `color: ${foreground}`,
      font && `font-family: ${escapeHtml(font)}`,
      fontSize && `font-size: ${fontSize}px`,
      `font-weight: ${(style.weight ?? table.weight) === 'bold' ? 700 : 400}`,
      (style.slant ?? table.slant) === 'italic' && 'font-style: italic',
      `padding: ${padding.map((side) => `${side ?? 0}px`).join(' ')}`
    ]

    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      const css = toLine(borders[side])

      if (css) {
        parts.push(`border-${side}: ${css}`)
      }
    }

    return parts.filter(Boolean).join('; ')
  }

  previewFormat(columnId: number, slot: TableSlotItem, format: TableFormat | null, isChange: boolean, entries: TableEntry[]) {
    const shown = this.shownColumns.find((candidate) => candidate.column?.id === columnId)
    const content = shown && this.#findSlot(shown, slot)
    if (!shown || !content) return ''

    const expression = this.#getSlotValueExpression(content, shown)
    if (!expression) return ''

    const changed: TableSlotContent = isChange
      ? {
          ...content,
          change: {
            ...content.change,
            format: createDynamicValue(format)
          }
        }
      : {
          ...content,
          format: createDynamicValue(format)
        }
    const container = this.#createSlotContainer(changed, expression)

    for (const entry of entries) {
      const scope = this.#getValueScope(changed, this.#getCells(shown, entry.current, entry.compare)[0], container)
      const value = isChange ? scope.change : scope.value
      if (value == undefined) continue

      try {
        const result: unknown = isChange ? container.getDifferenceValue(scope.current, scope.compare, this.#environment, Number(value), this.#getScopeVariables(scope)) : container.getValue(scope.current, scope.compare, this.#environment, value, this.#getScopeVariables(scope), container)

        return new DOMParser().parseFromString(String(result), 'text/html').body.textContent
      } catch {
        return ''
      }
    }

    return ''
  }

  previewPart(part: TablePartItem, entry: TableEntry | undefined): GridPreview | undefined {
    const settings = this.#table.settings

    if (part.type === 'section') {
      const section = findSection(this.#configuration, part.id)
      if (!section) return undefined

      const layers = [settings.sections, settings.table]
      const width = this.shownColumns.filter((shown) => shown.section === section).reduce((sum, shown) => sum + this.#getWidth(shown) * shown.span, 0)

      const name = escapeHtml(section.name)
      const content = this.#wrap(
        section.heading.wrap,
        this.#renderLayout(section.heading.layout, layers, (slot) => this.#renderPlainSlot(slot, {}, name), true),
        width,
        0
      )

      return this.#getPreview(content, this.#getCellStyle([], section.heading.background, layers, {}, false), width)
    }

    const shown = this.shownColumns.find((candidate) => candidate.column?.id === part.id)
    const column = shown?.column
    if (!shown || !column) return undefined

    if (part.type === 'heading') {
      const layers = [settings.headings, settings.table]
      const scope = { repeat: shown.repeat }

      const width = this.#getWidth(shown) * shown.span
      const name = escapeHtml(shown.name)
      const content = this.#wrap(
        column.heading.wrap,
        this.#renderLayout(column.heading.layout, layers, (slot) => this.#renderPlainSlot(slot, scope, name), true),
        width,
        0
      )

      return this.#getPreview(content, this.#getCellStyle([], column.heading.background, layers, scope, false), width)
    }

    const cell: EvaluatedCell = entry
      ? this.#getCells(shown, entry.current, entry.compare)[0]
      : {
          empty: true,
          scope: {}
        }
    const cells = column[part.type]
    const layers = [settings.cells, settings.table]
    const width = this.#getWidth(shown)
    const content = this.#wrap(
      cells.wrap,
      this.#renderLayout(cells.layout, layers, (slot) => this.#renderSlot(slot, shown, cell), true),
      width,
      0
    )

    return this.#getPreview(content, this.#getCellStyle([], cells.background, layers, cell.scope, false), width)
  }

  #getPreview(grid: string, style: string, width: number): GridPreview {
    return {
      html: `<table class="sftools-table" style="position: static; margin: 0; width: max-content; font-family: ${escapeHtml(this.#table.settings.table.font ?? '')}"><tbody><tr><td style="width: ${width}px; ${style}">${grid}</td></tr></tbody></table>`,
      width
    }
  }

  #prepareTable(draggedItem: TableItem | null) {
    ExpressionCache.reset()

    this.#draggedItem = draggedItem
    this.#compiled.clear()
    this.#slotContainers.clear()
    this.#columnValues.clear()
    this.#unfiltered = undefined

    let rows = this.#prepareRows()

    this.#unlimitedRows = rows
    this.rows = this.#limit(rows)

    const columns = this.#table.sections.flatMap((section) => this.#getShownColumns(section))
    const shown = this.#editing ? columns : columns.filter((entry) => entry.column && !entry.dimmed)

    let start = 0

    this.shownColumns = shown.map((entry) => {
      const placed = { ...entry, start }

      start += entry.span

      return placed
    })

    this.shownSections = this.#table.sections.filter((section) => this.shownColumns.some((entry) => entry.section === section))

    if (this.#clicked.length > 0) {
      rows = this.#sortClicked(rows)

      this.#environment = new TableEnvironment(this.#configuration.variables, this.#comparedData, false, rows)
      this.rows = this.#limit(rows)
    }
  }

  #renderHeadings() {
    return `${this.#getSectionRow()}${this.#getHeadingRow()}`
  }

  get #shownRowCount() {
    return this.#editing ? Math.min(EDITOR_ROW_LIMIT, this.rows.length) : this.rows.length
  }

  #renderRows(start: number, end: number) {
    const closesTable = !this.#table.summaries.some((summary) => summary.place === 'below')

    return this.rows
      .slice(start, end)
      .map((entry, offset) => {
        const cells = this.shownColumns.map((shown) => this.#getCells(shown, entry.current, entry.compare))
        const row = start + offset

        return this.#getBodyRow(cells, closesTable && row === this.#shownRowCount - 1, row)
      })
      .join('')
  }

  #watchLastRow() {
    if (this.#drawnRowCount >= this.#shownRowCount) return

    this.#observer ??= new IntersectionObserver(
      (records) => {
        if (records.some((record) => record.isIntersecting)) {
          this.#drawMoreRows()
        }
      },
      { rootMargin: '400px' }
    )

    const rows = this.tableElement.tBodies[0].rows

    this.#observer.observe(rows[rows.length - 1])
  }

  #drawMoreRows() {
    this.#observer?.disconnect()

    const end = Math.min(this.#drawnRowCount + ROW_BATCH, this.#shownRowCount)

    this.tableElement.tBodies[0].insertAdjacentHTML('beforeend', this.#renderRows(this.#drawnRowCount, end))
    this.#drawnRowCount = end

    void renderLazyImages(this.tableElement)

    this.#watchLastRow()
    this.emit('render')
  }

  applyStickyRows(below = 0) {
    const sticky = this.#table.settings.stickyHeadings && !this.#editing
    const top = this.#host.getBoundingClientRect().top + window.scrollY

    this.#host.style.maxHeight = sticky ? `max(200px, calc(100vh - ${Math.round(top + below) + 16}px))` : ''
    this.#host.style.overflowY = sticky ? 'auto' : ''

    const footer = this.tableElement.tFoot

    if (footer && sticky) {
      let bottom = -parseFloat(getComputedStyle(this.#host).paddingBottom)

      for (const row of Array.from(footer.rows).reverse()) {
        for (const cell of row.cells) {
          cell.style.position = 'sticky'
          cell.style.bottom = `${bottom}px`
          cell.style.zIndex = '1'
        }

        bottom += row.getBoundingClientRect().height
      }
    }

    if (!sticky) return

    const rows = this.tableElement.rows
    const height = rows[0].getBoundingClientRect().height

    for (const row of [rows[0], rows[1]]) {
      for (const cell of row.cells) {
        cell.style.position = 'sticky'
        cell.style.top = `${row.rowIndex * height}px`
        cell.style.zIndex = '1'
      }
    }
  }

  #limit(rows: TableEntry[]) {
    const limit = this.#query?.limit ?? this.#table.settings.rows.limit

    return limit === null ? rows : rows.slice(0, Math.max(0, limit))
  }

  #sortClicked(entries: TableEntry[]) {
    const levels = this.#clicked.flatMap((level) => {
      const parts = level.key.split(':')

      if (parts[0] === 'section') {
        const section = findSection(this.#configuration, Number(parts[1]))

        return section ? [{ order: level.order, flip: false, get: (entry: TableEntry) => this.#getSectionSortValue(section, { current: entry.current, compare: entry.compare }) }] : []
      }

      const shown = this.shownColumns.find((candidate) => candidate.column?.id === Number(parts[1]) && candidate.copy === Number(parts[2]))

      return shown ? [{ order: level.order, flip: !!shown.container?.flip, get: (entry: TableEntry) => this.#getShownSortValue(shown, entry) }] : []
    })

    const keys = entries.map((entry) => levels.map((level) => level.get(entry)))
    const order = entries.map((_, index) => index)

    order.sort((a, b) => {
      for (let level = 0; level < levels.length; level++) {
        const result = compareClicked(keys[a][level], keys[b][level], levels[level].order, levels[level].flip)

        if (result !== 0) {
          return result
        }
      }

      return a - b
    })

    return order.map((index) => entries[index])
  }

  #getShownSortValue(shown: ShownColumn, entry: TableEntry) {
    const cell = this.#getCells(shown, entry.current, entry.compare)[0]
    const column = shown.column

    return !column || column.sort.root === null ? cell.scope.value : this.#evaluate(column.sort, cell.scope)
  }

  #getColumnKey(shown: ShownColumn) {
    return shown.column ? `column:${shown.column.id}:${shown.copy}` : undefined
  }

  #getSortAttributes(key: string | undefined) {
    if (this.#editing || !key) return ''

    const index = this.#clicked.findIndex((entry) => entry.key === key)
    const order = index === -1 ? 0 : this.#clicked[index].order

    return ` data-sortable-key="${escapeHtml(key)}" data-sortable="${order}" data-sortable-index="${this.#clicked.length > 1 && index !== -1 ? index + 1 : ''}"`
  }

  #prepareRows() {
    const settings = this.#table.settings
    const variables = this.#configuration.variables
    const rows = settings.rows
    const data = this.#data

    this.#comparedData = data
    this.#environment = new TableEnvironment(variables, data)

    if (!data) return []

    if (rows.entityReferenceFilter.root !== null) {
      const changed = [...data].map((entry) => (this.#isTrue(rows.entityReferenceFilter, entry) ? { ...entry, compare: entry.current } : entry))

      this.#comparedData = Object.assign(changed, {
        timestamp: data.timestamp,
        reference: data.reference,
        joined: data.joined,
        kicked: data.kicked,
        missing: data.missing,
        subject: data.subject
      })
      this.#environment = new TableEnvironment(variables, this.#comparedData)
    }

    const comparedData = this.#comparedData as TableArray

    let shown = [...comparedData]

    if (rows.entityFilter.root !== null) {
      shown = shown.filter((entry) => this.#isTrue(rows.entityFilter, entry))

      this.#environment = new TableEnvironment(variables, comparedData, false, shown)
    }

    const order = this.#query?.order

    if (order) {
      shown = orderEntries(shown, order)

      this.#environment = new TableEnvironment(variables, comparedData, false, shown)
    } else if (rows.sort.length > 0) {
      shown = this.#sort(shown, rows.sort)

      this.#environment = new TableEnvironment(variables, comparedData, false, shown)
    }

    return shown
  }

  #isTrue(expression: BlockExpression, entry: TableEntry) {
    return !!this.#evaluate(expression, { current: entry.current, compare: entry.compare })
  }

  #sort(entries: TableEntry[], levels: TableSortLevel[]) {
    const keys = entries.map((entry) => levels.map((level) => this.#getSortLevelValue(level, entry)))
    const order = entries.map((_, index) => index)

    order.sort((a, b) => {
      for (let level = 0; level < levels.length; level++) {
        const result = compareSortValues(keys[a][level], keys[b][level], levels[level].descending)

        if (result !== 0) {
          return result
        }
      }

      return a - b
    })

    return order.map((index) => entries[index])
  }

  #getSortLevelValue(level: TableSortLevel, entry: TableEntry) {
    const scope = {
      current: entry.current,
      compare: entry.compare
    }

    if (level.target === 'expression') {
      return this.#evaluate(level.expression, scope)
    } else if (level.target === 'column') {
      const column = level.targetId === null ? undefined : findColumn(this.#configuration, level.targetId)

      return column && this.#getColumnSortValue(column, scope)
    }

    const section = level.targetId === null ? undefined : findSection(this.#configuration, level.targetId)

    return section && this.#getSectionSortValue(section, scope)
  }

  #getSectionSortValue(section: TableSection, scope: EvaluationScope) {
    return section.sort.root === null ? undefined : this.#evaluate(section.sort, scope)
  }

  #getColumnSortValue(column: TableColumn, scope: EvaluationScope) {
    const value = this.#evaluate(column.value, scope)

    return column.sort.root === null ? value : this.#evaluate(column.sort, { ...scope, value })
  }

  #getShownColumns(section: TableSection): ShownColumn[] {
    if (section.columns.length === 0) {
      return [
        {
          section,
          column: null,
          copy: 0,
          name: '',
          dimmed: false,
          start: 0,
          span: 1,
          compares: false
        }
      ]
    }

    return section.columns.flatMap((column) => this.#getColumnCopies(section, column))
  }

  #getColumnCopies(section: TableSection, column: TableColumn): ShownColumn[] {
    const condition = this.#compile(column.condition)
    const shown = {
      section,
      column,
      value: column.value,
      container: this.#createContainer(column),
      copy: 0,
      name: this.#getName(column),
      dimmed: condition !== null && !this.#environment.evaluate(condition),
      start: 0,
      span: column.repeat.mode === 'split' ? clamp(Math.round(column.repeat.count) || 1, 1, 50) : 1,
      compares: showsChange(column)
    }

    if (column.repeat.mode !== 'each') {
      return [shown]
    }

    const items = this.#getRepeatItems(column)

    if (items.length === 0) {
      return [{ ...shown, dimmed: true }]
    }

    return items.slice(0, 100).map((entry, index) => {
      const repeat = {
        item: entry.entity ?? entry.value,
        index
      }

      const heading = column.repeat.heading.root !== null ? this.#evaluate(column.repeat.heading, { repeat }) : entry.value

      const showsItem = isBlock(column.value.root) && column.value.root.type === 'item'
      const item = entry.entity ? createBlockExpression(createBlock('header_of', { header: 'Name', entity: 'item' })) : entry.expression
      const value = showsItem && item ? item : column.value

      return {
        ...shown,
        container: this.#createContainer(column, value),
        value,
        item: entry.expression,
        copy: index,
        name: entry.empty ? '' : heading == undefined || typeof heading === 'object' ? `${shown.name} ${index + 1}` : String(heading),
        dimmed: shown.dimmed || !!entry.empty,
        repeat
      }
    })
  }

  #getName(column: TableColumn) {
    const name = column.name

    if (!name.dynamic) return name.value

    const result = this.#evaluate(name.expression, {})

    return result == undefined || result === '' || typeof result === 'object' ? name.value : String(result)
  }

  #getRepeatItems(column: TableColumn): RepeatItem[] {
    const root = column.repeat.items.root

    if (isBlock(root) && root.type === 'array_of') {
      return root.slots.map((node) => {
        if (node === null) {
          return {
            value: undefined,
            empty: true
          }
        }

        const expression = createBlockExpression(node)

        return {
          value: this.#evaluate(expression, {}) ?? getNodeLabel(node, this.#configuration.variables),
          expression
        }
      })
    }

    const values = this.#toArray(this.#evaluate(column.repeat.items, {})).filter((value) => value !== '')

    if (values.some((value) => value != undefined)) {
      return values.map((value) => (this.#isEntityPair(value) ? { value: value[0].Name, entity: value[0] } : { value }))
    }

    const arrays = this.rows.map((entry) => this.#toArray(this.#evaluate(column.repeat.items, { current: entry.current, compare: entry.compare })))
    const count = Math.max(0, ...arrays.map((entries) => entries.length))

    return Array.from({ length: count }, (_, index) => ({
      value: undefined,
      expression: createBlockExpression(createBlock('at', {}, [createLiteral('number', index + 1), root]))
    }))
  }

  #toArray(value: unknown): unknown[] {
    if (Array.isArray(value)) return value

    return typeof value === 'object' && value !== null ? Object.values(value) : []
  }

  #isEntityPair(value: unknown): value is ScriptEntity[] {
    return Array.isArray(value) && (value as SegmentedArray).segmented === true
  }

  #getRepeat(shown: ShownColumn, current: ScriptEntity, compare: ScriptEntity, environment = this.#environment): RepeatValues | undefined {
    if (!shown.item || !shown.repeat) return shown.repeat

    const compiled = this.#compile(shown.item)
    const scope = {
      current,
      compare
    }

    return {
      item: environment.evaluate(compiled, this.#createScope(scope, compiled, environment)),
      index: shown.repeat.index
    }
  }

  #createContainer(column: TableColumn, value = column.value) {
    const container = new ScriptContainer(String(column.id))

    container.expr = this.#compile(value) ?? undefined
    container.flip = getHeaderMapping(value)?.flip ?? false

    return container
  }

  #getFormat(format: TableDynamicValue<TableFormat | null>) {
    if (format.dynamic) return this.#compile(format.expression)

    return format.value && ARG_FORMATTERS[format.value]
  }

  #getCells(shown: ShownColumn, current: ScriptEntity, compare: ScriptEntity): EvaluatedCell[] {
    const compiled = shown.container?.expr as Expression | undefined
    const scope = {
      current,
      compare,
      container: shown.container,
      repeat: this.#getRepeat(shown, current, compare)
    }

    const value = this.#environment.evaluate(compiled, this.#createScope(scope, compiled))
    const past = this.#environment.compare
    const compareScope = shown.compares
      ? {
          ...scope,
          current: compare,
          repeat: this.#getRepeat(shown, compare, compare, past)
        }
      : undefined
    const compareValue = compareScope && past.evaluate(compiled, this.#createScope(compareScope, compiled, past))

    if (shown.column?.repeat.mode !== 'split') {
      return [this.#getCell(shown, value, scope, compareValue, compareScope)]
    }

    const values: unknown[] = Array.isArray(value) ? value : []
    const compareValues: unknown[] = Array.isArray(compareValue) ? compareValue : []

    return Array.from({ length: shown.span }, (_, index) => {
      const repeat = {
        index
      }
      const splitScope = {
        ...scope,
        repeat
      }
      const splitCompareScope = compareScope && {
        ...compareScope,
        repeat
      }

      return this.#getCell(shown, values[index], splitScope, compareValues[index], splitCompareScope)
    })
  }

  #getCell(shown: ShownColumn, value: unknown, scope: EvaluationScope, compareValue: unknown, compareScope: EvaluationScope | undefined): EvaluatedCell {
    if (!shown.column || !shown.container || value == undefined) {
      return {
        empty: true,
        scope,
        compareScope
      }
    }

    return {
      empty: false,
      scope: {
        ...scope,
        value
      },
      compareScope: compareScope && {
        ...compareScope,
        value: compareValue
      }
    }
  }

  #getSlotScope(content: TableSlotContent, shown: ShownColumn, cell: EvaluatedCell) {
    const expression = this.#getSlotValueExpression(content, shown)

    return expression ? this.#getValueScope(content, cell, this.#getSlotContainer(content, expression)) : cell.scope
  }

  #renderSlot(content: TableSlotContent, shown: ShownColumn, cell: EvaluatedCell): RenderedSlot {
    const expression = this.#getSlotValueExpression(content, shown)
    if (!expression) return this.#renderPlainSlot(content, cell.scope, '')

    const container = this.#getSlotContainer(content, expression)
    const scope = this.#getValueScope(content, cell, container)
    const image = showsImage(content, expression)

    return {
      html: scope.value == undefined ? '' : image ? this.#getImage(content, toLink(scope.value)) : this.#formatValue(container, content.change, scope),
      image,
      scope
    }
  }

  #renderPlainSlot(content: TableSlotContent, scope: EvaluationScope, name: string): RenderedSlot {
    return {
      html: this.#getSlotContent(content, scope, name),
      image: showsImage(content),
      scope
    }
  }

  #findSlot(shown: ShownColumn, item: TableSlotItem) {
    return shown.column?.[item.part].layout.slots.find((slot) => slot.id === item.id)?.content
  }

  #getSlotValueExpression(content: TableSlotContent, shown: ShownColumn) {
    if (!showsValue(content)) return undefined

    return content.kind === 'text' ? content.text.expression : shown.value
  }

  #getValueScope(content: TableSlotContent, cell: EvaluatedCell, container: ScriptContainer): EvaluationScope {
    const hasOwnValue = content.kind === 'text'
    const value = hasOwnValue ? this.#evaluate(content.text.expression, cell.scope) : cell.scope.value
    const compareScope = content.change.shown && value != undefined ? cell.compareScope : undefined
    const compareValue = compareScope && (hasOwnValue ? this.#evaluate(content.text.expression, compareScope, this.#environment.compare) : compareScope.value)
    const difference = compareValue == undefined ? NaN : (container.flip ? -1 : 1) * (Number(value) - Number(compareValue))

    return {
      ...cell.scope,
      value,
      change: isNaN(difference) ? undefined : difference,
      container
    }
  }

  #formatValue(container: ScriptContainer, change: TableChange, scope: EvaluationScope) {
    try {
      const formatted: unknown = container.getValue(scope.current, scope.compare, this.#environment, scope.value, this.#getScopeVariables(scope), container)
      const content = String(formatted) === '[object Object]' ? '{ }' : String(formatted)
      const difference = scope.change

      if (difference === undefined || (difference === 0 && !change.showZero)) {
        return content
      }

      const text = Math.abs(difference) === 0 ? '±0' : container.getDifferenceValue(scope.current, scope.compare, this.#environment, difference, this.#getScopeVariables(scope))
      const html = CellGenerator.Difference(difference, change.brackets ? '()' : false, change.position === 'below' ? 'below' : undefined, text)

      return content + html.replace('<span', `<span style="${this.#getChangeStyle(change, scope)}"`)
    } catch {
      return escapeHtml(String(scope.value))
    }
  }

  #getChangeStyle(change: TableChange, scope: EvaluationScope) {
    const style = change.style
    const background = this.#resolveDynamicValue([change.background], scope, toBackground)
    const foreground = this.#resolveDynamicValue([style.foreground], scope, toColor) ?? (background ? invertColor(parseColor(background), true) : undefined)
    const padding = [style.padding.top, style.padding.right, style.padding.bottom, style.padding.left]

    const parts = [
      background && `background: ${escapeHtml(background)}; border-radius: 3px`,
      foreground && `color: ${foreground}`,
      style.font && `font-family: ${escapeHtml(style.font)}`,
      style.fontSize && `font-size: ${style.fontSize}px`,
      style.weight && `font-weight: ${style.weight === 'bold' ? 700 : 400}`,
      style.slant && `font-style: ${style.slant === 'italic' ? 'italic' : 'normal'}`,
      padding.some((side) => side !== null) && `padding: ${padding.map((side) => `${side ?? 0}px`).join(' ')}`
    ]

    return parts.filter(Boolean).join('; ')
  }

  #getSlotContainer(content: TableSlotContent, value: BlockExpression) {
    let containers = this.#slotContainers.get(content)

    if (containers === undefined) {
      containers = new Map()
      this.#slotContainers.set(content, containers)
    }

    let container = containers.get(value)

    if (container === undefined) {
      container = this.#createSlotContainer(content, value)
      containers.set(value, container)
    }

    return container
  }

  #createSlotContainer(content: TableSlotContent, value: BlockExpression) {
    const container = new ScriptContainer('')
    const mapping = getHeaderMapping(value)

    container.format = this.#getFormat(content.format) ?? mapping?.format
    container.differenceFormat = this.#getFormat(content.change.format) ?? (mapping?.differenceFormat ? true : undefined)
    container.flip = content.change.inverted ?? mapping?.flip ?? false

    return container
  }

  #getSlotContent(content: TableSlotContent, scope: EvaluationScope, name: string) {
    if (content.kind === 'value') {
      return name
    } else if (content.kind === 'text') {
      if (!content.text.dynamic) return escapeHtml(content.text.value)

      const value = this.#evaluate(content.text.expression, scope)
      if (value == undefined) return ''
      if (showsImage(content)) return this.#getImage(content, toLink(value))

      const valueScope = {
        ...scope,
        value
      }

      return this.#formatValue(this.#getSlotContainer(content, content.text.expression), content.change, valueScope)
    }

    return this.#getImage(content, this.#resolveDynamicValue([content.image], scope, toLink))
  }

  #getImage(content: TableSlotContent, link: string | undefined) {
    const width = content.width
    const height = content.height ?? (width === null ? 22 : null)
    const size = content.fit === 'size' ? [width !== null && `width: ${width}px`, height !== null && `height: ${height}px`, 'object-fit: contain'] : ['position: absolute', 'inset: 0', 'width: 100%', 'height: 100%', `object-fit: ${content.fit}`]
    const style = [...size, 'vertical-align: middle'].filter(Boolean).join('; ')

    return link ? getPictureHtml(link, style) : ''
  }

  #renderLayout(layout: Grid<TableSlotContent>, layers: TableLayer[], render: (content: TableSlotContent) => RenderedSlot, preview = false) {
    const display = layout.columns.some((track) => track.size === 'fill') ? 'grid' : 'inline-grid'

    const slots = layout.slots.map((slot) => {
      const rendered = render(slot.content)
      const style = slot.content.style
      const styles = [style, ...layers]
      const alignment = getAlignment(styles)
      const padding = (['top', 'right', 'bottom', 'left'] as const).map((side) => `${getPadding(styles, side) ?? 0}px`)
      const vertical = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[alignment.vertical]
      const text = this.#getSlotTextStyle(style, rendered.scope)
      const parts = [`grid-area: ${slot.row + 1} / ${slot.column + 1} / span ${slot.rows} / span ${slot.columns}`, 'display: flex', 'flex-direction: column', `justify-content: ${vertical}`, 'min-width: 0', `padding: ${padding.join(' ')}`, `text-align: ${alignment.horizontal}`]

      if (text) {
        parts.push(text)
      }

      if (preview) {
        parts.push('min-width: 12px', 'min-height: 12px')
      }

      if (fillsSlot(slot.content, rendered.image)) {
        parts.push('position: relative')
      }

      const inner = rendered.image ? '<div style="line-height: 0">' : '<div>'

      return `<div${preview ? ` data-slot="${slot.id}"` : ''} style="${parts.join('; ')}">${inner}${rendered.html}</div></div>`
    })

    return `<div style="display: ${display}; grid-template-columns: ${getTrackTemplate(layout.columns)}; grid-template-rows: ${getTrackTemplate(layout.rows)}; gap: ${layout.rowGap}px ${layout.columnGap}px; vertical-align: middle${preview ? '; min-width: max-content' : ''}">${slots.join('')}</div>`
  }

  #getSlotTextStyle(style: TableTextStyle, scope: EvaluationScope) {
    const foreground = this.#resolveDynamicValue([style.foreground], scope, toColor)
    const parts = [foreground && `color: ${foreground}`, style.font && `font-family: ${escapeHtml(style.font)}`, style.fontSize && `font-size: ${style.fontSize}px`, style.weight && `font-weight: ${style.weight === 'bold' ? 700 : 400}`, style.slant && `font-style: ${style.slant === 'italic' ? 'italic' : 'normal'}`]

    return parts.filter(Boolean).join('; ')
  }

  #getSingleSlotStyles(layout: Grid<TableSlotContent>) {
    return layout.slots.length === 1 ? [layout.slots[0].content.style] : []
  }

  #getSectionRow() {
    const settings = this.#table.settings

    let start = 0
    let html = '<tr>'

    for (const section of this.shownSections) {
      const columns = this.shownColumns.filter((shown) => shown.section === section)
      const end = start + columns.length - 1
      const span = columns.reduce((sum, shown) => sum + shown.span, 0)
      const dragged = this.#draggedItem?.type === 'section' && this.#draggedItem.id === section.id
      const layout = section.heading.layout
      const layers = [settings.sections, settings.table]
      const grid = !dragged && layout.slots.length > 1
      const style = this.#getCellStyle(dragged ? [] : this.#getSingleSlotStyles(layout), dragged ? null : section.heading.background, layers, {}, !grid)
      const name = escapeHtml(section.name)
      const width = columns.reduce((sum, shown) => sum + this.#getWidth(shown) * shown.span, 0)
      const inner = grid ? this.#renderLayout(layout, layers, (slot) => this.#renderPlainSlot(slot, {}, name)) : this.#getSlotContent(layout.slots[0].content, {}, name)
      const content = dragged ? '' : this.#wrap(section.heading.wrap, inner, width, grid ? 0 : this.#getSidePadding([...this.#getSingleSlotStyles(layout), ...layers]))
      const top = this.#getLine([section.borders.top, settings.table.borders.top])
      const borders = [`border-top: ${top}`, `border-right: ${this.#getVerticalLine(end, 'sections')}`]

      if (start === 0) {
        borders.push(`border-left: ${this.#getLeftLine('sections')}`)
      }

      const sortable = section.sort.root !== null

      html += `<td colspan="${span}"${this.#getSortAttributes(sortable ? `section:${section.id}` : undefined)} style="cursor: ${this.#editing ? 'grab' : sortable ? 'pointer' : 'default'}; ${style} ${borders.join('; ')}">${content}</td>`

      start = end + 1
    }

    return `${html}</tr>`
  }

  #getHeadingRow() {
    const settings = this.#table.settings

    let html = '<tr>'

    this.shownColumns.forEach((shown, index) => {
      const column = shown.column
      const blank = !column || this.belongsTo(shown, this.#draggedItem)
      const scope = { repeat: shown.repeat }
      const width = this.#getWidth(shown) * shown.span
      const layout = column?.heading.layout
      const grid = !blank && !!layout && layout.slots.length > 1
      const own = blank || !layout ? [] : this.#getSingleSlotStyles(layout)
      const layers = [settings.headings, settings.table]
      const style = this.#getCellStyle(own, blank ? null : column.heading.background, layers, scope, !grid)
      const top = this.#getLine([settings.sections.borders.bottom, settings.table.borders.rows])
      const below = [settings.headings.borders.bottom, settings.table.borders.rows]
      const bottom = this.#getLine(column ? [column.borders.top, ...below] : below)
      const borders = [`border-top: ${top}`, `border-bottom: ${bottom}`, `border-right: ${this.#getVerticalLine(index, 'headings')}`]

      if (index === 0) {
        borders.push(`border-left: ${this.#getLeftLine('headings')}`)
      }

      if (!column) {
        borders.push(this.#getEmptySectionStyle(index, 'headings'))
      }

      const name = escapeHtml(shown.name)
      const inner = blank || !layout ? '' : grid ? this.#renderLayout(layout, layers, (slot) => this.#renderPlainSlot(slot, scope, name)) : this.#getSlotContent(layout.slots[0].content, scope, name)
      const content = blank ? '' : this.#wrap(column.heading.wrap, inner, width, grid ? 0 : this.#getSidePadding([...own, ...layers]))

      const place = !blank && layout && !grid && fillsSlot(layout.slots[0].content, showsImage(layout.slots[0].content)) ? 'position: relative; ' : ''

      html += `<td colspan="${shown.span}"${this.#getSortAttributes(this.#getColumnKey(shown))} style="width: ${width}px; cursor: ${column && this.#editing ? 'grab' : 'pointer'}; ${place}${shown.dimmed ? 'opacity: 0.35; ' : ''}${style} ${borders.join('; ')}">${content}</td>`
    })

    return `${html}</tr>`
  }

  #getBodyRow(cells: EvaluatedCell[][], last: boolean, row: number) {
    const settings = this.#table.settings
    const edge = last ? 'bottom' : 'rows'
    const layers = [settings.cells, settings.table]

    let html = `<tr data-row="${row}">`

    this.shownColumns.forEach((shown, index) => {
      const column = shown.column
      const blank = !column || this.belongsTo(shown, this.#draggedItem)

      cells[index].forEach((cell, splitIndex) => {
        const shownPart = blank ? undefined : cell.empty && column.empty.shown ? column.empty : column.cells
        const layout = shownPart?.layout
        const single = layout?.slots.length === 1 ? this.#renderSlot(layout.slots[0].content, shown, cell) : undefined
        const grid = !!layout && !single
        const own = layout ? this.#getSingleSlotStyles(layout) : []
        const style = this.#getCellStyle(own, blank ? null : this.#getCellBackground(column, cell), layers, cell.scope, !grid, single?.scope)
        const below = last ? [shown.section.borders.bottom, settings.table.borders.bottom] : [shown.section.borders.rows, settings.cells.borders.rows, settings.table.borders.rows]
        const bottom = this.#getLine(column ? [column.borders[edge], ...below] : below)
        const right = column && splitIndex < shown.span - 1 ? this.#getLine([column.borders.columns, shown.section.borders.columns, settings.cells.borders.columns, settings.table.borders.columns]) : this.#getVerticalLine(index, 'cells')
        const borders = [`border-bottom: ${bottom}`, `border-right: ${right}`]

        if (index === 0 && splitIndex === 0) {
          borders.push(`border-left: ${this.#getLeftLine('cells')}`)
        }

        if (!column) {
          borders.push(this.#getEmptySectionStyle(index, 'cells'))
        }

        const width = this.#getWidth(shown)
        const inner = single ? single.html : layout ? this.#renderLayout(layout, layers, (slot) => this.#renderSlot(slot, shown, cell)) : ''
        const content = shownPart ? this.#wrap(shownPart.wrap, inner, width, grid ? 0 : this.#getSidePadding([...own, ...layers])) : ''

        const place = single && layout && fillsSlot(layout.slots[0].content, single.image) ? 'position: relative; ' : ''

        html += `<td style="${shown.span > 1 ? `width: ${width}px; ` : ''}cursor: pointer; ${place}${shown.dimmed ? 'opacity: 0.35; ' : ''}${style} ${borders.join('; ')}">${content}</td>`
      })
    })

    return `${html}</tr>`
  }

  #renderSummaries(place: TableSummaryPlace) {
    const summaries = this.#table.summaries.filter((summary) => summary.place === place)

    return summaries.map((summary, index) => this.#getSummaryRow(summary, place === 'below' && index === summaries.length - 1)).join('')
  }

  #getSummaryRow(summary: TableSummary, last: boolean) {
    const settings = this.#table.settings
    const layer = summary.layer
    const layers = [layer, settings.cells, settings.table]
    const top = toLine(layer.borders.top) === undefined ? '' : ` border-top: ${this.#getLine([layer.borders.top])};`
    const below = last ? [layer.borders.bottom, settings.table.borders.bottom] : [layer.borders.bottom, settings.cells.borders.rows, settings.table.borders.rows]

    let html = `<tr data-summary="${summary.id}">`

    this.shownColumns.forEach((shown, index) => {
      const column = shown.column
      const blank = !column || this.belongsTo(shown, this.#draggedItem)
      const cell = column ? summary.cells.find((entry) => entry.columnId === column.id) : undefined

      for (let splitIndex = 0; splitIndex < shown.span; splitIndex++) {
        const style = this.#getCellStyle(cell ? [cell.style] : [], blank ? null : (cell?.background ?? null), layers, {}, true)
        const split = !!column && splitIndex < shown.span - 1
        const inner = split || index < this.shownColumns.length - 1
        const right = inner && layer.borders.columns ? this.#getLine([layer.borders.columns]) : split ? this.#getLine([column.borders.columns, shown.section.borders.columns, settings.cells.borders.columns, settings.table.borders.columns]) : this.#getVerticalLine(index, 'cells')
        const borders = [`border-bottom: ${this.#getLine(below)}`, `border-right: ${right}`]

        if (index === 0 && splitIndex === 0) {
          borders.push(`border-left: ${this.#getLeftLine('cells')}`)
        }

        if (!column) {
          borders.push(this.#getEmptySectionStyle(index, 'cells'))
        }

        const content = blank ? '' : this.#getSummaryContent(summary, shown, column, cell, splitIndex)

        html += `<td style="cursor: ${this.#editing ? 'grab' : 'default'}; ${shown.dimmed ? 'opacity: 0.35; ' : ''}${style}${top} ${borders.join('; ')}">${content}</td>`
      }
    })

    return `${html}</tr>`
  }

  #getSummaryContent(summary: TableSummary, shown: ShownColumn, column: TableColumn, cell: TableSummaryCell | undefined, splitIndex: number) {
    const shows = cell && cell.shows !== 'row' ? cell.shows : column.id === summary.nameColumnId ? 'name' : summary.calculation

    if (shows === 'nothing') {
      return ''
    } else if (shows === 'text') {
      return escapeHtml(cell?.text ?? '')
    } else if (shows === 'name') {
      return escapeHtml(String((summary.name.dynamic ? this.evaluateTable(summary.name.expression) : summary.name.value) ?? ''))
    }

    const expression = shown.value ?? column.value
    const mapping = getHeaderMapping(expression)
    if (shows !== 'formula' && (!cell || cell.shows === 'row') && (isRowIndex(expression) || mapping?.statistics === false)) return ''

    const value = shows === 'formula' ? this.evaluateTable(cell?.formula ?? createBlockExpression()) : this.#calculate(shows, this.#getColumnValues(shown, splitIndex), !!mapping && !mapping.decimal)
    if (value == undefined) return ''

    const own = cell && (cell.format.dynamic || cell.format.value !== null) ? this.#getFormat(cell.format) : undefined

    return this.#formatPlain(value, own ?? (shows === 'count' ? undefined : this.#getColumnFormat(shown)))
  }

  #getColumnValues(shown: ShownColumn, splitIndex: number) {
    const key = `${shown.start}:${splitIndex}`

    let values = this.#columnValues.get(key)

    if (values === undefined) {
      values = this.#unlimitedRows.flatMap((entry) => {
        const cell = this.#getCells(shown, entry.current, entry.compare)[splitIndex]

        return cell.empty ? [] : [cell.scope.value]
      })

      this.#columnValues.set(key, values)
    }

    return values
  }

  #calculate(calculation: Exclude<TableSummaryCalculation, 'nothing'>, values: unknown[], whole: boolean) {
    if (calculation === 'count') return values.length

    const numbers = values.map(Number).filter((value) => Number.isFinite(value))
    if (numbers.length === 0) return undefined

    const shorten = whole ? Math.trunc : round

    if (calculation === 'sum') {
      return numbers.reduce((sum, value) => sum + value, 0)
    } else if (calculation === 'average') {
      return shorten(numbers.reduce((sum, value) => sum + value, 0) / numbers.length)
    } else if (calculation === 'lowest') {
      return Math.min(...numbers)
    } else if (calculation === 'highest') {
      return Math.max(...numbers)
    }

    const sorted = [...numbers].sort((a, b) => a - b)
    const middle = Math.floor(sorted.length / 2)

    return sorted.length % 2 === 1 ? sorted[middle] : shorten((sorted[middle - 1] + sorted[middle]) / 2)
  }

  #getColumnFormat(shown: ShownColumn) {
    const slot = shown.column?.cells.layout.slots.find((entry) => entry.content.kind === 'value')?.content
    const value = shown.value ?? shown.column?.value

    return (slot && this.#getFormat(slot.format)) || (value && getHeaderMapping(value)?.format) || undefined
  }

  #formatPlain(value: unknown, format: ScriptContainer['format']) {
    const container = new ScriptContainer('')

    container.format = format

    try {
      return String(container.getValue(undefined, undefined, this.#environment, value, {}, container))
    } catch {
      return escapeHtml(String(value))
    }
  }

  #getEmptySectionStyle(index: number, row: TableRowKind) {
    const right = index < this.shownColumns.length - 1 ? this.#getVerticalLine(index, row) : 'none'

    return `background: transparent; border-bottom: none; border-left: none; border-right: ${right}`
  }

  #getWidth(shown: ShownColumn) {
    return shown.column ? (shown.column.width ?? getDefaultWidth(shown.value ?? shown.column.value, shown.name)) : 100
  }

  #wrap(wrap: TableWrap, content: string, width: number, padding: number) {
    const fixed = this.#table.settings.widthPolicy === 'fixed'
    const inner = Math.max(20, width - padding - 2)

    if (wrap === 'grow' && !fixed) {
      return content
    } else if (wrap !== 'wrap') {
      return `<div style="width: ${inner}px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${content}</div>`
    }

    return `<div style="display: inline-block; ${fixed ? 'width' : 'max-width'}: ${inner}px; white-space: normal; overflow-wrap: anywhere; vertical-align: bottom">${content}</div>`
  }

  #getCellBackground(column: TableColumn, cell: EvaluatedCell) {
    if (!cell.empty) return column.cells.background
    if (column.empty.shown) return column.empty.background

    return column.cells.background.dynamic ? null : column.cells.background
  }

  #getScopeVariables(scope: EvaluationScope) {
    return {
      ...scope.repeat,
      change: scope.change,
      row: scope.current
    }
  }

  #createScope(scope: EvaluationScope, compiled: Expression | null | undefined, environment = this.#environment) {
    const result = new ExpressionScope(environment).with(scope.current, scope.compare).via(scope.container)

    if ('value' in scope) {
      return result.addSelf(scope.value).add(this.#getScopeVariables(scope))
    }

    return result.add(compiled && this.#readsRow.has(compiled) ? this.#getScopeVariables(scope) : scope.repeat)
  }

  #compile(expression: BlockExpression) {
    let compiled = this.#compiled.get(expression)

    if (compiled === undefined) {
      const text = compileBlockExpression(expression, this.#configuration.variables)

      compiled = this.#environment.create(text)
      this.#compiled.set(expression, compiled)

      if (compiled && /\brow\b/.test(text)) {
        this.#readsRow.add(compiled)
      }
    }

    return compiled
  }

  #evaluate(expression: BlockExpression, scope: EvaluationScope, environment = this.#environment) {
    const compiled = this.#compile(expression)

    return environment.evaluate(compiled, this.#createScope(scope, compiled, environment))
  }

  #resolveDynamicValue<TValue>(values: TableDynamicValue<TValue | null>[], scope: EvaluationScope, convert: (result: unknown) => TValue | undefined) {
    for (const entry of values) {
      if (entry.dynamic) {
        const result = this.#evaluate(entry.expression, scope)
        const converted = result == undefined || result === '' ? undefined : convert(result)

        if (converted !== undefined) {
          return converted
        }
      } else if (entry.value !== null) {
        return entry.value
      }
    }

    return undefined
  }

  #getSidePadding(styles: TableTextStyle[]) {
    return (getPadding(styles, 'left') ?? 0) + (getPadding(styles, 'right') ?? 0)
  }

  #getCellStyle(own: TableTextStyle[], background: TableDynamicValue<string | null> | null, layers: TableLayer[], scope: EvaluationScope, padded: boolean, slotScope = scope) {
    const table = layers[layers.length - 1]
    const above = layers.slice(0, -1)
    const styles = [...own, ...layers]

    const ownBackground = this.#resolveDynamicValue([...(background ? [background] : []), ...above.map((layer) => layer.background)], scope, toBackground)
    const shownBackground = ownBackground ?? this.#resolveDynamicValue([table.background], scope, toBackground) ?? ''
    const ownForeground =
      this.#resolveDynamicValue(
        own.map((style) => style.foreground),
        slotScope,
        toColor
      ) ??
      this.#resolveDynamicValue(
        above.map((style) => style.foreground),
        scope,
        toColor
      )

    const foreground = ownForeground ?? (ownBackground ? invertColor(parseColor(shownBackground), true) : undefined) ?? this.#resolveDynamicValue([table.foreground], scope, toColor) ?? ''

    const font = first(styles.map((style) => style.font))
    const fontSize = first(styles.map((style) => style.fontSize))
    const rowHeight = this.#resolveDynamicValue(
      layers.map((layer) => layer.rowHeight),
      scope,
      toSize
    )
    const alignment = getAlignment(styles)
    const weight = first(styles.map((style) => style.weight))
    const slant = first(styles.map((style) => style.slant))
    const left = padded ? (getPadding(styles, 'left') ?? 0) : 0
    const right = padded ? (getPadding(styles, 'right') ?? 0) : 0
    const top = padded ? getPadding(styles, 'top') : undefined
    const bottom = padded ? getPadding(styles, 'bottom') : undefined
    const vertical = top !== undefined || bottom !== undefined

    const style = [`background: ${escapeHtml(shownBackground)};`, `color: ${foreground};`, `text-align: ${alignment.horizontal};`, `vertical-align: ${alignment.vertical};`, `font-weight: ${weight === 'bold' ? 700 : 400};`, `padding-left: ${left}px;`, `padding-right: ${right}px;`]

    if (slant === 'italic') {
      style.push('font-style: italic;')
    }

    if (font) {
      style.push(`font-family: ${escapeHtml(font)};`)
    }

    if (fontSize) {
      style.push(`font-size: ${fontSize}px;`)
    }

    if (vertical) {
      style.push(`padding-top: ${top ?? 0}px;`, `padding-bottom: ${bottom ?? 0}px;`)
    }

    if (rowHeight) {
      style.push(`height: ${rowHeight}px;`)
    } else if (vertical) {
      style.push(`height: calc(1.06em + ${(top ?? 0) + (bottom ?? 0) + 1}px);`)
    }

    return style.join(' ')
  }

  #getLine(lines: (TableLine | null)[]) {
    const fallback = this.#editing ? EDIT_LINE : 'none'

    for (const line of lines) {
      const css = toLine(line)

      if (css !== undefined) {
        return css ?? fallback
      }
    }

    return fallback
  }

  #getVerticalLine(index: number, row: TableRowKind) {
    const settings = this.#table.settings
    const shown = this.shownColumns[index]
    const next = this.shownColumns[index + 1]
    const lines: (TableLine | null)[] = []

    if (row === 'cells' && shown.column && next?.column === shown.column) {
      lines.push(shown.column.borders.columns)
    } else if (row === 'cells') {
      if (shown.column) {
        lines.push(shown.column.borders.right)
      }

      if (next?.column) {
        lines.push(next.column.borders.left)
      }
    }

    if (next?.section === shown.section) {
      lines.push(shown.section.borders.columns)
    } else {
      lines.push(shown.section.borders.right)

      if (next) {
        lines.push(next.section.borders.left)
      }
    }

    if (next) {
      const layer = settings[row]

      lines.push(layer.borders.columns)

      if (next.section !== shown.section) {
        lines.push(settings.sections.borders.columns)
      }
    }

    lines.push(next ? settings.table.borders.columns : settings.table.borders.right)

    if (next && next.section !== shown.section) {
      lines.push(SECTION_LINE)
    }

    return this.#getLine(lines)
  }

  #getLeftLine(row: TableRowKind) {
    const shown = this.shownColumns[0]
    const lines: (TableLine | null)[] = []

    if (row === 'cells' && shown.column) {
      lines.push(shown.column.borders.left)
    }

    lines.push(shown.section.borders.left, this.#table.settings.table.borders.left)

    return this.#getLine(lines)
  }
}
