import { type Rectangle } from '@utils/position'
import { SignalSource } from '@utils/signals'
import { type TableArray } from '~/script/table'
import { findBox, findColumn, findSection, findSectionOfColumn, findSummary, getFirstTable, getFirstTableSections, moveColumn, moveSection, moveSummary } from '~/xun/configuration/structure'
import type { GridArea, TableConfiguration, TableItem, TableSection, TableSummaryPlace } from '~/xun/configuration/types'
import { PageRenderer } from '~/xun/renderer/page'
import { type ShownColumn } from '~/xun/renderer/renderer'
import { PageController } from './page-controller'
import type { TableInsertPoint, TableMenu, TableSelection, TableStripItem, TableSummaryInsertPoint } from './types'

type TableControllerSignals = {
  select: [selection: TableSelection | null]
  menu: [menu: TableMenu]
  change: [configuration: TableConfiguration]
}

type DragHandlers = {
  start: () => HTMLElement
  move: (x: number, y: number) => void
  drop: () => void
  /**
   * The ghost only follows the pointer up and down, and the table does not scroll sideways
   */
  vertical?: boolean
}

export class TableController extends SignalSource<TableControllerSignals> {
  pageRenderer: PageRenderer

  #host: HTMLElement
  #tableOutline: HTMLDivElement
  #boxOutline: HTMLDivElement
  #pageController: PageController
  #configuration: TableConfiguration
  #selection: TableSelection | null = null
  #draggedItem: TableItem | null = null
  #draggedSummaryId: number | null = null

  constructor(host: HTMLElement, configuration: TableConfiguration, data: TableArray | undefined) {
    super()

    this.#host = host
    this.#configuration = configuration

    this.pageRenderer = new PageRenderer(host, configuration, true)
    this.pageRenderer.setData(data)
    this.pageRenderer.subscribe('render', () => this.#drawOutline())

    this.#tableOutline = document.createElement('div')
    this.#tableOutline.className = 'pointer-events-none absolute z-2 border-2 border-blue-500'
    this.#tableOutline.hidden = true

    this.#boxOutline = document.createElement('div')
    this.#boxOutline.className = 'pointer-events-none absolute z-10 border-2 border-blue-500'
    this.#boxOutline.hidden = true

    this.#pageController = new PageController(
      this.pageRenderer,
      host,
      () => this.#configuration,
      (next, selection) => this.#commit(next, selection),
      (selection) => this.select(selection)
    )

    this.tableRenderer.host.append(this.#tableOutline)
    host.append(this.#boxOutline)
    host.addEventListener('click', (event) => this.#handleClick(event))
    host.addEventListener('contextmenu', (event) => this.#openMenu(event))
    host.addEventListener('pointerdown', (event) => this.#startDrag(event))
  }

  get tableRenderer() {
    return this.pageRenderer.tableRenderer
  }

  setConfiguration(configuration: TableConfiguration) {
    const previous = this.#configuration
    if (configuration === previous) return

    this.#configuration = configuration

    if (configuration.page === previous.page && configuration.variables === previous.variables) return

    if (this.#selection?.type === 'cells' && (configuration.page.rows !== previous.page.rows || configuration.page.columns !== previous.page.columns)) {
      this.#selection = null
      this.emit('select', null)
    }

    this.pageRenderer.setConfiguration(configuration)
    this.render()
  }

  update(configuration: TableConfiguration, data: TableArray | undefined) {
    this.#configuration = configuration
    this.pageRenderer.setConfiguration(configuration)
    this.pageRenderer.setData(data)
    this.render()
  }

  destroy() {
    this.pageRenderer.destroy()
  }

  render() {
    this.pageRenderer.render(this.#draggedItem)

    const dragged = this.#draggedSummaryId === null ? undefined : this.#getSummaryRow(this.#draggedSummaryId)

    for (const cell of dragged?.cells ?? []) {
      cell.replaceChildren()
    }

    if (this.#selection && !this.#exists(this.#selection)) {
      this.select(null)
    }
  }

  select(selection: TableSelection | null) {
    this.#selection = selection

    this.#drawOutline()
    this.emit('select', selection)
  }

  /**
   * Adds a box over the selected cells of the page grid
   */
  addBox(area: GridArea) {
    this.#pageController.addBox(area)
  }

  #commit(configuration: TableConfiguration, selection: TableSelection | null) {
    this.#configuration = configuration
    this.pageRenderer.setConfiguration(configuration)
    this.render()
    this.select(selection)
    this.emit('change', configuration)
  }

  reveal(selection: TableSelection) {
    const area = this.#getSelectionArea(selection)
    const scroller = this.tableRenderer.host
    const host = scroller.getBoundingClientRect()

    if (area && area.right > host.right) {
      scroller.scrollLeft += area.right - host.right
    } else if (area && area.left < host.left) {
      scroller.scrollLeft -= host.left - area.left
    }
  }

  getInsertPoints() {
    if (this.#draggedItem || this.#draggedSummaryId !== null) return []

    const rows = this.tableRenderer.tableElement.rows
    const heading = rows[1].getBoundingClientRect()
    const bottom = rows[rows.length - 1].getBoundingClientRect().bottom
    const sections = getFirstTableSections(this.#configuration)
    const points = this.#getSelectionPoints()

    for (const section of sections.filter((entry) => entry.columns.length === 0)) {
      const slot = rows[1].cells[this.#getShownColumnIndexes({ type: 'section', id: section.id })[0]].getBoundingClientRect()

      points.push({
        label: 'add_column',
        x: (slot.left + slot.right) / 2,
        y: (heading.top + heading.bottom) / 2,
        line: {
          top: heading.top,
          height: bottom - heading.top
        },
        sectionId: section.id,
        index: 0
      })
    }

    return this.#placePoints(points)
  }

  getSummaryInsertPoints(): TableSummaryInsertPoint[] {
    const selection = this.#selection
    if (this.#draggedItem || this.#draggedSummaryId !== null || selection?.type !== 'summary') return []

    const configuration = this.#configuration
    const row = this.#getSummaryRow(selection.id)
    const table = getFirstTable(configuration)
    const summary = findSummary(configuration, selection.id)
    if (!row || !summary) return []

    const origin = this.#host.getBoundingClientRect()
    const area = row.getBoundingClientRect()
    const clip = this.tableRenderer.host.getBoundingClientRect()
    const x = (Math.max(area.left, clip.left) + Math.min(area.right, clip.right)) / 2 - origin.left
    const index = table.summaries.indexOf(summary)

    return [area.top, area.bottom].map((y, offset) => ({
      x,
      y: y - origin.top,
      side: offset === 0 ? 'top' : 'bottom',
      insert: {
        table: table.id,
        index: index + offset,
        place: summary.place
      }
    }))
  }

  #getSelectionPoints(): TableInsertPoint[] {
    const selection = this.#selection
    if (!selection || (selection.type !== 'column' && selection.type !== 'section')) return []

    const area = this.#getSelectionArea(selection)
    if (!area) return []

    const row = this.tableRenderer.tableElement.rows[selection.type === 'section' ? 0 : 1].getBoundingClientRect()
    const y = (row.top + row.bottom) / 2

    if (selection.type === 'section') {
      const index = this.#getSectionIndex(selection.id)

      return [
        { label: 'insert_section_left', x: area.left, y, line: null, sectionId: null, index },
        { label: 'insert_section_right', x: area.right, y, line: null, sectionId: null, index: index + 1 }
      ]
    }

    const section = findSectionOfColumn(this.#configuration, selection.id) as TableSection
    const index = section.columns.findIndex((column) => column.id === selection.id)

    return [
      { label: 'insert_column_left', x: area.left, y, line: null, sectionId: section.id, index },
      { label: 'insert_column_right', x: area.right, y, line: null, sectionId: section.id, index: index + 1 }
    ]
  }

  #placePoints(points: TableInsertPoint[]): TableInsertPoint[] {
    const host = this.#host.getBoundingClientRect()
    const clip = this.tableRenderer.host.getBoundingClientRect()

    return points
      .filter((point) => point.x >= clip.left - 1 && point.x <= clip.right + 1 && point.y >= 61)
      .map((point) => ({
        ...point,
        x: Math.max(clip.left + 12, point.x) - host.left,
        y: point.y - host.top,
        line: point.line && { top: point.line.top - host.top, height: point.line.height }
      }))
  }

  #exists(selection: TableSelection) {
    const configuration = this.#configuration

    switch (selection.type) {
      case 'section':
        return findSection(configuration, selection.id) !== undefined
      case 'column':
        return findColumn(configuration, selection.id) !== undefined
      case 'box':
        return findBox(configuration, selection.id) !== undefined
      case 'cells':
        return selection.row + selection.rows <= this.pageRenderer.gridRows.length && selection.column + selection.columns <= configuration.page.columns.length
      case 'summary':
        return findSummary(configuration, selection.id) !== undefined
      case 'summary-cell':
        return findSummary(configuration, selection.id) !== undefined && findColumn(configuration, selection.column) !== undefined
    }
  }

  #getShownColumnIndexes(item: TableItem) {
    return this.tableRenderer.shownColumns.flatMap((shown, index) => (this.tableRenderer.belongsTo(shown, item) ? [index] : []))
  }

  #findShownColumn(cellIndex: number, rowIndex: number) {
    const columns = this.tableRenderer.shownColumns

    return rowIndex === 1 ? columns[cellIndex] : (columns.find((shown) => cellIndex >= shown.start && cellIndex < shown.start + shown.span) as ShownColumn)
  }

  #getShownCells(row: HTMLTableRowElement, index: number) {
    const shown = this.tableRenderer.shownColumns[index]

    return row.rowIndex === 1 ? [row.cells[index]] : Array.from(row.cells).slice(shown.start, shown.start + shown.span)
  }

  #getSectionIndex(id: number) {
    return this.tableRenderer.shownSections.findIndex((section) => section.id === id)
  }

  #getSummaryRow(id: number) {
    return this.tableRenderer.tableElement.querySelector<HTMLTableRowElement>(`tr[data-summary="${id}"]`) ?? undefined
  }

  #getItemArea(item: TableItem) {
    const rows = this.tableRenderer.tableElement.rows
    const indexes = this.#getShownColumnIndexes(item)
    if (indexes.length === 0) return undefined

    const first = rows[1].cells[indexes[0]].getBoundingClientRect()
    const last = rows[1].cells[indexes[indexes.length - 1]].getBoundingClientRect()
    const top = item.type === 'section' ? rows[0].getBoundingClientRect().top : first.top

    return new DOMRect(first.left, top, last.right - first.left, rows[rows.length - 1].getBoundingClientRect().bottom - top)
  }

  #place(element: HTMLElement, area: Rectangle, container: HTMLElement) {
    const origin = container.getBoundingClientRect()

    element.style.left = `${area.left - origin.left + container.scrollLeft}px`
    element.style.top = `${area.top - origin.top + container.scrollTop}px`
    element.style.width = `${area.right - area.left}px`
    element.style.height = `${area.bottom - area.top}px`
  }

  #getSelectionArea(selection: TableSelection) {
    const rows = this.tableRenderer.tableElement.rows

    if (selection.type === 'box') {
      return this.pageRenderer.getBoxElement(selection.id)?.getBoundingClientRect()
    } else if (selection.type === 'summary') {
      return this.#getSummaryRow(selection.id)?.getBoundingClientRect()
    } else if (selection.type === 'summary-cell') {
      const row = this.#getSummaryRow(selection.id)
      const indexes = this.#getShownColumnIndexes({
        type: 'column',
        id: selection.column
      })
      if (!row || indexes.length === 0) return undefined

      const cells = indexes.flatMap((index) => this.#getShownCells(row, index))
      const first = cells[0].getBoundingClientRect()
      const last = cells[cells.length - 1].getBoundingClientRect()

      return new DOMRect(first.left, first.top, last.right - first.left, first.height)
    } else if (selection.type === 'section') {
      return rows[0].cells[this.#getSectionIndex(selection.id)]?.getBoundingClientRect()
    } else if (selection.type !== 'column') {
      return undefined
    }

    const indexes = this.#getShownColumnIndexes({ type: 'column', id: selection.id })
    if (indexes.length === 0) return undefined

    const first = rows[1].cells[indexes[0]].getBoundingClientRect()
    const last = rows[1].cells[indexes[indexes.length - 1]].getBoundingClientRect()
    const bottom = rows.length > 2 ? rows[rows.length - 1].getBoundingClientRect().bottom : first.bottom

    return new DOMRect(first.left, first.top, last.right - first.left, bottom - first.top)
  }

  #drawOutline() {
    const selection = this.#selection && this.#exists(this.#selection) ? this.#selection : null
    const area = selection ? this.#getSelectionArea(selection) : undefined
    const isBox = selection?.type === 'box'

    this.#tableOutline.hidden = !area || isBox || this.#draggedItem !== null || this.#draggedSummaryId !== null
    this.#boxOutline.hidden = !area || !isBox

    if (area) {
      this.#place(isBox ? this.#boxOutline : this.#tableOutline, area, isBox ? this.#host : this.tableRenderer.host)
    }

    this.#pageController.drawSelection(selection)
  }

  #getCell(event: MouseEvent) {
    const cell = (event.target as HTMLElement).closest('td')

    return cell && cell.closest('table') === this.tableRenderer.tableElement ? cell : undefined
  }

  #getSummaryItem(cell: HTMLTableCellElement): TableSelection | undefined {
    const id = (cell.parentElement as HTMLTableRowElement).dataset.summary
    if (id === undefined) return undefined

    const shown = this.#findShownColumn(cell.cellIndex, 2)

    if (!shown?.column) {
      return {
        type: 'summary',
        id: Number(id)
      }
    }

    return {
      type: 'summary-cell',
      id: Number(id),
      column: shown.column.id
    }
  }

  #getPageItem(event: MouseEvent): TableSelection | TableStripItem | undefined {
    const target = event.target as HTMLElement
    const boxes = this.#pageController.getBoxesAt(event.clientX, event.clientY)
    const selection = this.#selection
    const strip = target.closest<HTMLElement>('[data-strip-column], [data-strip-row]')
    const row = strip?.dataset.stripRow === undefined ? undefined : this.pageRenderer.gridRows[Number(strip.dataset.stripRow)]

    if (boxes.length > 0) {
      return {
        type: 'box',
        id: selection?.type === 'box' && boxes.includes(selection.id) ? selection.id : boxes[0]
      }
    } else if (target.dataset.cell !== undefined && target.parentElement === this.pageRenderer.root) {
      return this.#pageController.getCellsAt(event.clientX, event.clientY, selection)
    } else if (strip?.parentElement !== this.pageRenderer.root) {
      return undefined
    } else if (strip.dataset.stripColumn !== undefined) {
      return {
        type: 'page-column',
        index: Number(strip.dataset.stripColumn)
      }
    } else if (row && !row.spare) {
      return {
        type: 'page-row',
        index: row.row
      }
    }

    return undefined
  }

  #getItem(cell: HTMLTableCellElement): TableItem {
    const rowIndex = (cell.parentElement as HTMLTableRowElement).rowIndex

    if (rowIndex === 0) {
      return { type: 'section', id: this.tableRenderer.shownSections[cell.cellIndex].id }
    }

    const shown = this.#findShownColumn(cell.cellIndex, rowIndex)

    if (!shown.column) {
      return { type: 'section', id: shown.section.id }
    }

    return { type: 'column', id: shown.column.id }
  }

  #handleClick(event: MouseEvent) {
    const cell = this.#getCell(event)

    if (cell) {
      this.select(this.#getSummaryItem(cell) ?? this.#getItem(cell))

      return
    }

    const boxes = this.#pageController.getBoxesAt(event.clientX, event.clientY)
    const selection = this.#selection
    const index = selection?.type === 'box' ? boxes.indexOf(selection.id) : -1

    if (boxes.length > 0) {
      this.select({
        type: 'box',
        id: boxes[(index + 1) % boxes.length]
      })
    }
  }

  #openMenu(event: MouseEvent) {
    const cell = this.#getCell(event)
    const summary = cell && this.#getSummaryItem(cell)
    const item: TableSelection | TableStripItem | undefined =
      summary?.type === 'summary' || summary?.type === 'summary-cell'
        ? {
            type: 'summary',
            id: summary.id
          }
        : cell
          ? this.#getItem(cell)
          : this.#getPageItem(event)
    if (!item) return

    event.preventDefault()

    if (item.type === 'cells') {
      this.select(item)
    }

    this.emit('menu', {
      item,
      anchor: {
        top: event.clientY,
        bottom: event.clientY,
        left: event.clientX,
        right: event.clientX
      }
    })
  }

  #startDrag(event: PointerEvent) {
    const cell = this.#getCell(event)
    if (event.button !== 0) return

    if (!cell) {
      this.#pageController.start(event)

      return
    }

    const row = cell.parentElement as HTMLTableRowElement

    if (row.dataset.summary !== undefined) {
      this.#startSummaryDrag(event, Number(row.dataset.summary))

      return
    }

    const rowIndex = row.rowIndex
    const item = this.#getItem(cell)

    if (item.type === 'section' ? rowIndex !== 0 || getFirstTableSections(this.#configuration).length < 2 : rowIndex !== 1) return

    this.#trackDrag(event, {
      start: () => {
        const ghost = this.#cloneItem(item)

        this.#draggedItem = item
        this.render()

        return ghost
      },
      move: (x) => this.#moveItem(item, x),
      drop: () => this.#finishDrag(item)
    })
  }

  #startSummaryDrag(event: PointerEvent, id: number) {
    this.#trackDrag(event, {
      vertical: true,
      start: () => {
        const ghost = this.#cloneSummary(id)

        this.#draggedSummaryId = id
        this.render()

        return ghost
      },
      move: (x, y) => this.#moveSummary(id, y),
      drop: () => {
        this.#draggedSummaryId = null
        this.render()
        this.select({
          type: 'summary',
          id
        })
        this.emit('change', this.#configuration)
      }
    })
  }

  #trackDrag(event: PointerEvent, handlers: DragHandlers) {
    event.preventDefault()

    const scroller = this.tableRenderer.host
    const startX = event.clientX
    const startY = event.clientY

    let ghost: HTMLElement | undefined
    let offsetX = 0
    let offsetY = 0
    let pointerX = startX
    let pointerY = startY
    let frame = 0

    const scroll = () => {
      const area = scroller.getBoundingClientRect()
      const before = scroller.scrollLeft

      if (!handlers.vertical && pointerY >= area.top && pointerY <= area.bottom && pointerX >= area.left && pointerX <= area.right) {
        if (pointerX < area.left + 40) {
          scroller.scrollLeft -= 12
        } else if (pointerX > area.right - 40) {
          scroller.scrollLeft += 12
        }
      }

      if (scroller.scrollLeft !== before) {
        handlers.move(pointerX, pointerY)
      }

      frame = requestAnimationFrame(scroll)
    }

    const move = (moveEvent: PointerEvent) => {
      pointerX = moveEvent.clientX
      pointerY = moveEvent.clientY

      if (!ghost) {
        if (Math.hypot(pointerX - startX, pointerY - startY) < 5) return

        ghost = handlers.start()
        document.body.append(ghost)

        const box = ghost.getBoundingClientRect()

        offsetX = startX - box.left
        offsetY = startY - box.top
        frame = requestAnimationFrame(scroll)
      }

      if (!handlers.vertical) {
        ghost.style.left = `${pointerX - offsetX}px`
      }

      ghost.style.top = `${pointerY - offsetY}px`

      handlers.move(pointerX, pointerY)
    }

    const stop = () => {
      document.removeEventListener('pointermove', move)

      if (!ghost) return

      cancelAnimationFrame(frame)
      ghost.remove()

      const swallow = (clickEvent: MouseEvent) => clickEvent.stopPropagation()

      window.addEventListener('click', swallow, { capture: true })
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }))

      handlers.drop()
    }

    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', stop, { once: true })
  }

  #finishDrag(item: TableItem) {
    this.#draggedItem = null
    this.render()
    this.select(item)
    this.emit('change', this.#configuration)
  }

  #moveItem(item: TableItem, x: number) {
    if (item.type === 'section') {
      this.#applyColumnOrder(moveSection(this.#configuration, item.id, this.#findSectionTarget(x)))
    } else {
      const target = this.#findColumnTarget(x)

      this.#applyColumnOrder(moveColumn(this.#configuration, item.id, target.sectionId, target.position))
    }
  }

  #moveSummary(id: number, y: number) {
    const target = this.#findSummaryTarget(id, y)

    this.#applySummaryOrder(moveSummary(this.#configuration, id, target.place, target.position))
  }

  #findSummaryTarget(id: number, y: number) {
    const table = this.tableRenderer.tableElement
    const rows = table.querySelectorAll<HTMLTableRowElement>('tr[data-row]')
    const top = rows.length > 0 ? rows[0].getBoundingClientRect().top : table.rows[1].getBoundingClientRect().bottom
    const bottom = rows.length > 0 ? rows[rows.length - 1].getBoundingClientRect().bottom : top
    const place: TableSummaryPlace = y < (top + bottom) / 2 ? 'above' : 'below'

    return {
      place,
      position: getFirstTable(this.#configuration).summaries.filter((summary) => {
        const row = summary.place === place && summary.id !== id ? this.#getSummaryRow(summary.id) : undefined
        if (!row) return false

        const area = row.getBoundingClientRect()

        return (area.top + area.bottom) / 2 < y
      }).length
    }
  }

  #getSummaryOrder(configuration: TableConfiguration) {
    return getFirstTable(configuration)
      .summaries.map((summary) => `${summary.place}:${summary.id}`)
      .join(',')
  }

  #applySummaryOrder(next: TableConfiguration) {
    if (this.#getSummaryOrder(next) === this.#getSummaryOrder(this.#configuration)) return

    const summaries = getFirstTable(next).summaries
    const tops = new Map(summaries.map((summary) => [summary.id, this.#getSummaryRow(summary.id)?.getBoundingClientRect().top]))

    this.#configuration = next
    this.pageRenderer.setConfiguration(next)
    this.render()

    for (const summary of summaries) {
      const row = this.#getSummaryRow(summary.id)
      const top = tops.get(summary.id)
      if (!row || top === undefined) continue

      const distance = top - row.getBoundingClientRect().top
      if (Math.abs(distance) < 1) continue

      for (const cell of row.cells) {
        cell.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
          duration: 150,
          easing: 'ease-out'
        })
      }
    }
  }

  #findSectionTarget(x: number) {
    return Array.from(this.tableRenderer.tableElement.rows[0].cells).filter((cell) => this.#getCenter(cell, cell) < x).length
  }

  #findColumnTarget(x: number) {
    const columns = this.tableRenderer.shownColumns
    const cells = Array.from(this.tableRenderer.tableElement.rows[1].cells)
    const found = cells.findIndex((cell) => this.#getLeft(cell) + cell.offsetWidth >= x)
    const section = columns[found === -1 ? cells.length - 1 : found].section

    return {
      sectionId: section.id,
      position: section.columns.filter((column) => {
        const indexes = this.#getShownColumnIndexes({ type: 'column', id: column.id })

        return this.#getCenter(cells[indexes[0]], cells[indexes[indexes.length - 1]]) < x
      }).length
    }
  }

  #applyColumnOrder(next: TableConfiguration) {
    if (this.#getColumnOrder(next) === this.#getColumnOrder(this.#configuration)) return

    const lefts = this.#getColumnLefts()

    this.#configuration = next
    this.pageRenderer.setConfiguration(next)
    this.render()

    const rows = Array.from(this.tableRenderer.tableElement.rows)

    getFirstTableSections(next).forEach((section, index) => this.#slide([rows[0].cells[index]], lefts.get(`section-${section.id}`)))
    this.tableRenderer.shownColumns.forEach((shown, index) =>
      this.#slide(
        rows.slice(1).flatMap((row) => this.#getShownCells(row, index)),
        lefts.get(this.#getShownKey(shown))
      )
    )
  }

  #getColumnOrder(configuration: TableConfiguration) {
    return getFirstTableSections(configuration)
      .map((section) => `${section.id}:${section.columns.map((column) => column.id).join(',')}`)
      .join('|')
  }

  #getShownKey(shown: ShownColumn) {
    return shown.column ? `column-${shown.column.id}-${shown.copy}` : `empty-${shown.section.id}`
  }

  #getColumnLefts() {
    const rows = this.tableRenderer.tableElement.rows
    const lefts = new Map<string, number>()

    getFirstTableSections(this.#configuration).forEach((section, index) => lefts.set(`section-${section.id}`, rows[0].cells[index].getBoundingClientRect().left))
    this.tableRenderer.shownColumns.forEach((shown, index) => lefts.set(this.#getShownKey(shown), rows[1].cells[index].getBoundingClientRect().left))

    return lefts
  }

  #slide(cells: HTMLTableCellElement[], left: number | undefined) {
    if (left === undefined) return

    const distance = left - cells[0].getBoundingClientRect().left
    if (Math.abs(distance) < 1) return

    for (const cell of cells) {
      cell.animate([{ transform: `translateX(${distance}px)` }, { transform: 'none' }], {
        duration: 150,
        easing: 'ease-out'
      })
    }
  }

  #getLeft(cell: HTMLTableCellElement) {
    return this.tableRenderer.tableElement.getBoundingClientRect().left + cell.offsetLeft
  }

  #getCenter(first: HTMLTableCellElement, last: HTMLTableCellElement) {
    return (this.#getLeft(first) + this.#getLeft(last) + last.offsetWidth) / 2
  }

  #cloneItem(item: TableItem) {
    const area = this.#getItemArea(item) as DOMRect
    const indexes = this.#getShownColumnIndexes(item)
    const table = this.tableRenderer.tableElement

    const ghost = document.createElement('table')
    ghost.className = 'sftools-table pointer-events-none z-50 border-2 border-blue-500 shadow-2xl'
    ghost.style.position = 'fixed'
    ghost.style.margin = '0'
    ghost.style.left = `${area.left}px`
    ghost.style.top = `${area.top}px`
    ghost.style.width = `${area.width}px`
    ghost.style.whiteSpace = 'nowrap'
    ghost.style.borderCollapse = 'separate'
    ghost.style.borderSpacing = '0'
    ghost.style.fontFamily = getFirstTable(this.#configuration).settings.table.font ?? ''

    const body = document.createElement('tbody')

    for (const row of table.rows) {
      if (row.rowIndex === 0 && item.type === 'column') continue

      const cells = row.rowIndex === 0 ? [row.cells[this.#getSectionIndex(item.id)]] : indexes.flatMap((index) => this.#getShownCells(row, index))
      const copy = document.createElement('tr')

      copy.append(...cells.map((cell) => cell.cloneNode(true)))
      body.append(copy)
    }

    ghost.append(body)

    return ghost
  }

  #cloneSummary(id: number) {
    const row = this.#getSummaryRow(id) as HTMLTableRowElement
    const area = row.getBoundingClientRect()
    const clip = this.tableRenderer.host.getBoundingClientRect()
    const left = Math.max(area.left, clip.left)

    const ghost = document.createElement('div')
    ghost.className = 'pointer-events-none z-50 overflow-hidden border-2 border-blue-500 shadow-2xl'
    ghost.style.position = 'fixed'
    ghost.style.left = `${left}px`
    ghost.style.top = `${area.top}px`
    ghost.style.width = `${Math.min(area.right, clip.right) - left}px`

    const table = document.createElement('table')
    table.className = 'sftools-table'
    table.style.position = 'relative'
    table.style.margin = `0 0 0 ${area.left - left}px`
    table.style.width = `${area.width}px`
    table.style.tableLayout = 'fixed'
    table.style.whiteSpace = 'nowrap'
    table.style.borderCollapse = 'separate'
    table.style.borderSpacing = '0'
    table.style.fontFamily = getFirstTable(this.#configuration).settings.table.font ?? ''

    const copy = document.createElement('tr')

    copy.append(
      ...Array.from(row.cells, (cell) => {
        const clone = cell.cloneNode(true) as HTMLTableCellElement

        clone.style.width = `${cell.getBoundingClientRect().width}px`

        return clone
      })
    )

    const body = document.createElement('tbody')

    body.append(copy)
    table.append(body)
    ghost.append(table)

    return ghost
  }
}
