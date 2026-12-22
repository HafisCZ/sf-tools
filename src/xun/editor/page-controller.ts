import { globalLocalize } from '@utils/localization'
import { createBox } from '~/xun/configuration/defaults'
import { addBox, addSpareRows, getRowsBetweenTables, placeBox, setColumnShare, setPageRowHeight } from '~/xun/configuration/page-grid'
import { findBox, getNextPageItemId, replacePage } from '~/xun/configuration/structure'
import type { GridArea, GridAxis, GridSide, TableBox, TableConfiguration, TablePage } from '~/xun/configuration/types'
import { type PageRenderer } from '~/xun/renderer/page'
import type { TableSelection } from './types'

type PageCell = {
  /**
   * Row as the page renderer draws it, spare rows included
   */
  row: number
  column: number
}

type PageSpan = {
  start: number
  end: number
}

type PageChange = (configuration: TableConfiguration, selection: TableSelection | null) => void

type PageSelect = (selection: TableSelection | null) => void

type PageLine = {
  axis: GridAxis
  /**
   * The line after this column, or under this row as the page renderer draws it
   */
  index: number
}

function getHandleCursor(sides: GridSide[]) {
  if (sides.length === 1) {
    return sides[0] === 'top' || sides[0] === 'bottom' ? 'ns-resize' : 'ew-resize'
  }

  return (sides[0] === 'top') === (sides[1] === 'left') ? 'nwse-resize' : 'nesw-resize'
}

const HANDLES: GridSide[][] = [['top', 'left'], ['top'], ['top', 'right'], ['right'], ['bottom', 'right'], ['bottom'], ['bottom', 'left'], ['left']]

const EDGES: GridSide[] = ['top', 'right', 'bottom', 'left']

const LINE_REACH = 6
const EDGE_REACH = 3
const MIN_COLUMN_WIDTH = 8
const MIN_ROW_HEIGHT = 8

export class PageController {
  #page: PageRenderer
  #host: HTMLElement
  #getConfiguration: () => TableConfiguration
  #change: PageChange
  #select: PageSelect
  #range: HTMLDivElement
  #ghost: HTMLDivElement
  #badge: HTMLDivElement
  #line: HTMLDivElement
  #handles: HTMLDivElement[]
  #edges: HTMLDivElement[]
  #box: TableBox | null = null
  #dragging = false

  constructor(page: PageRenderer, host: HTMLElement, getConfiguration: () => TableConfiguration, change: PageChange, select: PageSelect) {
    this.#page = page
    this.#host = host
    this.#getConfiguration = getConfiguration
    this.#change = change
    this.#select = select

    this.#range = document.createElement('div')
    this.#range.className = 'pointer-events-none absolute z-11 rounded-xs border border-blue-400 bg-blue-500/15'
    this.#range.hidden = true

    this.#ghost = document.createElement('div')
    this.#ghost.className = 'pointer-events-none absolute z-12 border-2 border-blue-500 bg-blue-500/15'
    this.#ghost.hidden = true

    this.#badge = document.createElement('div')
    this.#badge.className = 'pointer-events-none absolute z-13 rounded bg-blue-500 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-white'
    this.#badge.hidden = true

    this.#line = document.createElement('div')
    this.#line.className = 'pointer-events-none absolute z-12 bg-blue-500'
    this.#line.hidden = true

    this.#handles = HANDLES.map((sides) => {
      const handle = document.createElement('div')

      handle.className = 'absolute z-13 size-2.5 -translate-1/2 rounded-[2px] border-2 border-blue-500 bg-white'
      handle.style.cursor = getHandleCursor(sides)
      handle.hidden = true
      handle.addEventListener('pointerdown', (event) => this.#startBoxResize(event, sides))

      return handle
    })

    this.#edges = EDGES.map((side) => {
      const edge = document.createElement('div')

      edge.className = 'absolute z-12'
      edge.style.cursor = side === 'top' || side === 'bottom' ? 'row-resize' : 'col-resize'
      edge.hidden = true
      edge.addEventListener('pointerdown', (event) => this.#startEdgeResize(event, side))

      return edge
    })

    host.append(this.#range, this.#ghost, this.#badge, this.#line, ...this.#edges, ...this.#handles)
    host.addEventListener('pointermove', (event) => this.#showCursor(event))
  }

  /**
   * Starts selecting cells, moving a box or a size change when the pointer went down on the page grid
   */
  start(event: PointerEvent) {
    const target = event.target as HTMLElement
    const boxElement = target.closest<HTMLElement>('[data-box]')
    const box = boxElement?.parentElement === this.#page.root ? findBox(this.#getConfiguration(), Number(boxElement.dataset.box)) : undefined
    const line = this.#findLine(event.clientX, event.clientY)

    if (line) {
      if (line.axis === 'column') {
        this.#startColumnResize(event, line.index)
      } else {
        this.#startRowResize(event, line.index)
      }
    } else if (box) {
      this.#startMove(event, box)
    } else if (target.dataset.cell !== undefined && target.parentElement === this.#page.root) {
      this.#startSelect(event, {
        row: Number(target.dataset.row),
        column: Number(target.dataset.cell)
      })
    }
  }

  /**
   * Boxes under the point, the one on top first
   */
  getBoxesAt(x: number, y: number) {
    return document.elementsFromPoint(x, y).flatMap((element) => (element instanceof HTMLElement && element.parentElement === this.#page.root && element.dataset.box !== undefined ? [Number(element.dataset.box)] : []))
  }

  /**
   * The selected cells when the point is in them, else the one cell under the point
   */
  getCellsAt(x: number, y: number, selection: TableSelection | null): TableSelection {
    const cell = this.#cellAt(x, y)

    if (selection?.type === 'cells' && cell.row >= selection.row && cell.row < selection.row + selection.rows && cell.column >= selection.column && cell.column < selection.column + selection.columns) {
      return selection
    }

    return {
      type: 'cells',
      ...this.#toArea(cell, cell)
    }
  }

  /**
   * Adds a box over the selected cells, spare rows in them become rows
   */
  addBox(area: GridArea) {
    const configuration = this.#getConfiguration()
    const added = addSpareRows(configuration.page, this.#page.gridRows, area.row, area.row + area.rows - 1)
    const box = createBox(getNextPageItemId(configuration))

    this.#change(
      replacePage(
        configuration,
        addBox(added.page, {
          ...box,
          column: area.column,
          row: added.row,
          columns: area.columns,
          rows: area.rows
        })
      ),
      {
        type: 'box',
        id: box.id
      }
    )
  }

  /**
   * Draws the handles of the selected box or the tint of the selected cells, and lights their columns and rows in the size strips
   */
  drawSelection(selection: TableSelection | null) {
    const box = selection?.type === 'box' ? findBox(this.#getConfiguration(), selection.id) : undefined
    const element = box && this.#page.getBoxElement(box.id)

    this.#box = box ?? null
    this.#range.hidden = selection?.type !== 'cells'

    for (const handle of [...this.#handles, ...this.#edges]) {
      handle.hidden = !element || this.#dragging
    }

    for (const strip of this.#page.root.querySelectorAll(':scope > [data-strip-column], :scope > [data-strip-row]')) {
      strip.classList.remove('border-blue-400!', 'bg-blue-500/15')
    }

    if (selection?.type === 'cells') {
      this.#place(this.#range, this.#getCellsRect(selection))
      this.#lightStrips(selection)

      return
    } else if (!box || !element) {
      return
    }

    this.#lightStrips({
      column: box.column,
      row: this.#page.getGridRowIndex(box.row),
      columns: box.columns,
      rows: box.rows
    })

    const area = this.#toHost(element.getBoundingClientRect())
    const xs = [area.left, area.left + area.width / 2, area.left + area.width]
    const ys = [area.top, area.top + area.height / 2, area.top + area.height]
    const spots = [
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
      [2, 2],
      [1, 2],
      [0, 2],
      [0, 1]
    ]

    this.#handles.forEach((handle, index) => {
      handle.style.left = `${xs[spots[index][0]]}px`
      handle.style.top = `${ys[spots[index][1]]}px`
    })

    EDGES.forEach((side, index) => {
      const edge = this.#edges[index]
      const vertical = side === 'left' || side === 'right'
      const x = side === 'right' ? area.right : area.left
      const y = side === 'bottom' ? area.bottom : area.top

      edge.hidden ||= this.#getEdgeLine(box, side) === undefined
      edge.style.left = `${vertical ? x - EDGE_REACH : x}px`
      edge.style.top = `${vertical ? y : y - EDGE_REACH}px`
      edge.style.width = `${vertical ? EDGE_REACH * 2 : area.width}px`
      edge.style.height = `${vertical ? area.height : EDGE_REACH * 2}px`
    })
  }

  #getEdgeLine(box: TableBox, side: GridSide): PageLine | undefined {
    const top = this.#page.getGridRowIndex(box.row)
    const above = this.#page.gridRows[top - 1]

    if (side === 'left') {
      return box.column > 0
        ? {
            axis: 'column',
            index: box.column - 1
          }
        : undefined
    } else if (side === 'right') {
      return box.column + box.columns < this.#getConfiguration().page.columns.length
        ? {
            axis: 'column',
            index: box.column + box.columns - 1
          }
        : undefined
    } else if (side === 'bottom') {
      return {
        axis: 'row',
        index: top + box.rows - 1
      }
    }

    return above && !above.spare && !above.table
      ? {
          axis: 'row',
          index: top - 1
        }
      : undefined
  }

  #startEdgeResize(event: PointerEvent, side: GridSide) {
    const line = this.#box && event.button === 0 ? this.#getEdgeLine(this.#box, side) : undefined
    if (!line) return

    if (line.axis === 'column') {
      this.#startColumnResize(event, line.index)
    } else {
      this.#startRowResize(event, line.index)
    }
  }

  #getKeptSelection(): TableSelection | null {
    return this.#box
      ? {
          type: 'box',
          id: this.#box.id
        }
      : null
  }

  #lightStrips(area: GridArea) {
    for (let column = area.column; column < area.column + area.columns; column++) {
      this.#page.getStripElement('column', column)?.classList.add('border-blue-400!', 'bg-blue-500/15')
    }

    for (let row = area.row; row < area.row + area.rows; row++) {
      this.#page.getStripElement('row', row)?.classList.add('border-blue-400!', 'bg-blue-500/15')
    }
  }

  #toArea(start: PageCell, end: PageCell): GridArea {
    return {
      column: Math.min(start.column, end.column),
      row: Math.min(start.row, end.row),
      columns: Math.abs(start.column - end.column) + 1,
      rows: Math.abs(start.row - end.row) + 1
    }
  }

  #getCellsRect(area: GridArea) {
    const columns = this.#getColumnSpans()
    const rows = this.#getRowSpans()
    const left = columns[area.column].start
    const top = rows[area.row].start

    return new DOMRect(left, top, columns[area.column + area.columns - 1].end - left, rows[area.row + area.rows - 1].end - top)
  }

  #getColumnSpans(): PageSpan[] {
    return this.#getConfiguration().page.columns.map((share, column) => {
      const area = this.#page.getStripElement('column', column)?.getBoundingClientRect()

      return {
        start: area?.left ?? 0,
        end: area?.right ?? 0
      }
    })
  }

  #getRowSpans(): PageSpan[] {
    return this.#page.gridRows.map((row, index) => {
      const area = this.#page.getStripElement('row', index)?.getBoundingClientRect()

      return {
        start: area?.top ?? 0,
        end: area?.bottom ?? 0
      }
    })
  }

  #findSpanIndex(spans: PageSpan[], position: number) {
    const found = spans.findIndex((span) => position < span.end)

    return found === -1 ? spans.length - 1 : found
  }

  #cellAt(x: number, y: number): PageCell {
    return {
      row: this.#findSpanIndex(this.#getRowSpans(), y),
      column: this.#findSpanIndex(this.#getColumnSpans(), x)
    }
  }

  #findLine(x: number, y: number): PageLine | undefined {
    const top = this.#page.getStripElement('column', 0)?.getBoundingClientRect()
    const left = this.#page.getStripElement('row', 0)?.getBoundingClientRect()
    if (!top || !left) return undefined

    if (y >= top.top && y <= top.bottom) {
      const spans = this.#getColumnSpans()
      const index = spans.slice(0, -1).findIndex((span) => Math.abs(x - span.end) <= LINE_REACH)

      return index === -1
        ? undefined
        : {
            axis: 'column',
            index
          }
    } else if (x >= left.left && x <= left.right) {
      const rows = this.#page.gridRows
      const index = this.#getRowSpans().findIndex((span, row) => !rows[row].spare && !rows[row].table && Math.abs(y - span.end) <= LINE_REACH)

      return index === -1
        ? undefined
        : {
            axis: 'row',
            index
          }
    }

    return undefined
  }

  #showCursor(event: PointerEvent) {
    if (this.#dragging || event.buttons !== 0) return

    const line = this.#findLine(event.clientX, event.clientY)

    this.#page.root.style.cursor = line ? (line.axis === 'column' ? 'col-resize' : 'row-resize') : ''
  }

  #getStripRight() {
    return this.#page.getStripElement('row', 0)?.getBoundingClientRect().right ?? this.#page.root.getBoundingClientRect().left
  }

  #toHost(area: DOMRect) {
    const origin = this.#host.getBoundingClientRect()

    return new DOMRect(area.left - origin.left, area.top - origin.top, area.width, area.height)
  }

  #place(element: HTMLElement, area: DOMRect) {
    const local = this.#toHost(area)

    element.style.left = `${local.left}px`
    element.style.top = `${local.top}px`
    element.style.width = `${local.width}px`
    element.style.height = `${local.height}px`
    element.hidden = false
  }

  #showBadge(text: string, x: number, y: number) {
    const origin = this.#host.getBoundingClientRect()

    this.#badge.textContent = text
    this.#badge.style.left = `${x - origin.left}px`
    this.#badge.style.top = `${y - origin.top}px`
    this.#badge.hidden = false
  }

  #showArea(first: PageCell, last: PageCell) {
    const area = this.#getCellsRect(this.#toArea(first, last))

    this.#place(this.#ghost, area)
    this.#showBadge(
      globalLocalize('tables.box_size', {
        columns: last.column - first.column + 1,
        rows: last.row - first.row + 1
      }),
      area.right + 8,
      area.bottom - 22
    )
  }

  #endDrag() {
    this.#ghost.hidden = true
    this.#badge.hidden = true
    this.#line.hidden = true
    this.#dragging = false
  }

  #trackDrag(event: PointerEvent, move: (x: number, y: number) => void, drop: (moved: boolean) => void) {
    event.preventDefault()
    event.stopPropagation()

    const startX = event.clientX
    const startY = event.clientY

    let moved = false

    const follow = (moveEvent: PointerEvent) => {
      if (!moved && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 4) return

      moved = true
      this.#dragging = true

      for (const handle of [...this.#handles, ...this.#edges]) {
        handle.hidden = true
      }

      move(moveEvent.clientX, moveEvent.clientY)
    }

    const stop = () => {
      document.removeEventListener('pointermove', follow)

      if (moved) {
        const swallow = (clickEvent: MouseEvent) => clickEvent.stopPropagation()

        window.addEventListener('click', swallow, { capture: true })
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }))
      }

      this.#endDrag()
      drop(moved)
    }

    document.addEventListener('pointermove', follow)
    document.addEventListener('pointerup', stop, { once: true })
  }

  #clampRow(region: PageSpan, row: number) {
    return Math.min(region.end, Math.max(region.start, row))
  }

  #getRowsBetweenTables(row: number): PageSpan {
    const region = getRowsBetweenTables(this.#page.gridRows, row)

    return {
      start: region.first,
      end: region.last
    }
  }

  #commit(first: PageCell, last: PageCell, change: (page: TablePage, row: number) => TablePage, selection: TableSelection) {
    const configuration = this.#getConfiguration()
    const added = addSpareRows(configuration.page, this.#page.gridRows, first.row, last.row)

    this.#change(replacePage(configuration, change(added.page, added.row)), selection)
  }

  #startSelect(event: PointerEvent, start: PageCell) {
    const region = this.#getRowsBetweenTables(start.row)

    this.#select({
      type: 'cells',
      ...this.#toArea(start, start)
    })

    this.#trackDrag(
      event,
      (x, y) => {
        const cell = this.#cellAt(x, y)

        this.#select({
          type: 'cells',
          ...this.#toArea(start, {
            row: this.#clampRow(region, cell.row),
            column: cell.column
          })
        })
      },
      () => undefined
    )
  }

  #startMove(event: PointerEvent, box: TableBox) {
    const element = this.#page.getBoxElement(box.id)
    const start = this.#cellAt(event.clientX, event.clientY)
    const top = this.#page.getGridRowIndex(box.row)
    const columns = this.#getConfiguration().page.columns.length

    let first: PageCell = {
      row: top,
      column: box.column
    }

    this.#trackDrag(
      event,
      (x, y) => {
        const cell = this.#cellAt(x, y)
        if (this.#page.gridRows[cell.row].table) return

        const region = this.#getRowsBetweenTables(cell.row)
        const rows = Math.min(box.rows, region.end - region.start + 1)

        first = {
          row: Math.min(region.end - rows + 1, Math.max(region.start, cell.row - (start.row - top))),
          column: Math.min(columns - box.columns, Math.max(0, cell.column - (start.column - box.column)))
        }

        element?.style.setProperty('opacity', '0.35')
        this.#showArea(first, {
          row: first.row + rows - 1,
          column: first.column + box.columns - 1
        })
      },
      (moved) => {
        element?.style.removeProperty('opacity')
        if (!moved) return

        const region = this.#getRowsBetweenTables(first.row)
        const rows = Math.min(box.rows, region.end - region.start + 1)

        this.#commit(
          first,
          {
            row: first.row + rows - 1,
            column: first.column + box.columns - 1
          },
          (page, row) =>
            placeBox(page, box.id, {
              column: first.column,
              row,
              columns: box.columns,
              rows
            }),
          {
            type: 'box',
            id: box.id
          }
        )
      }
    )
  }

  #startBoxResize(event: PointerEvent, sides: GridSide[]) {
    const box = this.#box
    if (event.button !== 0 || !box) return

    const top = this.#page.getGridRowIndex(box.row)
    const region = this.#getRowsBetweenTables(top)
    const columns = this.#getConfiguration().page.columns.length

    let first: PageCell = {
      row: top,
      column: box.column
    }
    let last: PageCell = {
      row: top + box.rows - 1,
      column: box.column + box.columns - 1
    }

    this.#trackDrag(
      event,
      (x, y) => {
        const cell = this.#cellAt(x, y)
        const row = this.#clampRow(region, cell.row)

        first = {
          row: sides.includes('top') ? Math.min(row, top + box.rows - 1) : top,
          column: sides.includes('left') ? Math.min(cell.column, box.column + box.columns - 1) : box.column
        }
        last = {
          row: sides.includes('bottom') ? Math.max(row, top) : top + box.rows - 1,
          column: sides.includes('right') ? Math.min(columns - 1, Math.max(cell.column, box.column)) : box.column + box.columns - 1
        }

        this.#showArea(first, last)
      },
      (moved) => {
        if (!moved) return

        this.#commit(
          first,
          last,
          (page, row) =>
            placeBox(page, box.id, {
              column: first.column,
              row,
              columns: last.column - first.column + 1,
              rows: last.row - first.row + 1
            }),
          {
            type: 'box',
            id: box.id
          }
        )
      }
    )
  }

  #startColumnResize(event: PointerEvent, index: number) {
    const spans = this.#getColumnSpans()
    const left = spans[index]
    const right = spans[index + 1]
    const total = left.end - left.start + right.end - right.start
    const pageArea = this.#page.root.getBoundingClientRect()

    let width = left.end - left.start

    this.#trackDrag(
      event,
      (x) => {
        width = Math.min(total - MIN_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, x - left.start))

        const line = left.start + width + (right.start - left.end) / 2

        this.#place(this.#line, new DOMRect(line - 1, pageArea.top, 2, pageArea.height))
        this.#showBadge(globalLocalize('tables.pixels', { value: Math.round(width) }), line + 8, pageArea.top - 2)
      },
      (moved) => {
        if (!moved) return

        const configuration = this.#getConfiguration()
        const shares = configuration.page.columns[index] + configuration.page.columns[index + 1]

        this.#change(replacePage(configuration, setColumnShare(configuration.page, index, Math.round(((shares * width) / total) * 1000) / 1000)), this.#getKeptSelection())
      }
    )
  }

  #startRowResize(event: PointerEvent, index: number) {
    const span = this.#getRowSpans()[index]
    const pageArea = this.#page.root.getBoundingClientRect()
    const row = this.#page.gridRows[index].row

    let height = span.end - span.start

    this.#trackDrag(
      event,
      (x, y) => {
        height = Math.max(MIN_ROW_HEIGHT, Math.round(y - span.start))

        this.#place(this.#line, new DOMRect(pageArea.left, span.start + height - 1, pageArea.width, 2))
        this.#showBadge(globalLocalize('tables.pixels', { value: height }), this.#getStripRight() + 8, span.start + height - 26)
      },
      (moved) => {
        if (!moved) return

        const configuration = this.#getConfiguration()

        this.#change(replacePage(configuration, setPageRowHeight(configuration.page, row, height)), this.#getKeptSelection())
      }
    )
  }
}
