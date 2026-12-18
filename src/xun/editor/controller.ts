import { type Rectangle } from '@utils/position'
import { SignalSource } from '@utils/signals'
import { type TableArray } from '~/script/table'
import { findColumn, findSection, findSectionOf, getSections, getTableContent, moveColumn, moveSection } from '~/xun/configuration/structure'
import type { TableConfiguration, TableItem, TableSection } from '~/xun/configuration/types'
import { TableRenderer, type ShownColumn } from '~/xun/renderer/renderer'
import type { TableInsertPoint, TableMenu, TableSelection } from './types'

type TableControllerSignals = {
  select: [selection: TableSelection | null]
  menu: [menu: TableMenu]
  change: [configuration: TableConfiguration]
}

type DragHandlers = {
  start: () => HTMLElement
  move: (x: number) => void
  drop: () => void
}

export class TableController extends SignalSource<TableControllerSignals> {
  renderer: TableRenderer

  #host: HTMLElement
  #outline: HTMLDivElement
  #configuration: TableConfiguration
  #selection: TableSelection | null = null
  #dragItem: TableItem | null = null

  constructor(host: HTMLElement, configuration: TableConfiguration, data: TableArray | undefined) {
    super()

    this.#host = host
    this.#configuration = configuration

    this.renderer = new TableRenderer(host, configuration, true)
    this.renderer.setData(data)
    this.renderer.subscribe('render', () => this.#drawOutline())

    this.#outline = document.createElement('div')
    this.#outline.className = 'pointer-events-none absolute z-2 border-2 border-blue-500'
    this.#outline.hidden = true

    host.append(this.#outline)
    host.addEventListener('click', (event) => this.#select(event))
    host.addEventListener('contextmenu', (event) => this.#openMenu(event))
    host.addEventListener('pointerdown', (event) => this.#startDrag(event))
  }

  setConfiguration(configuration: TableConfiguration) {
    const previous = this.#configuration
    if (configuration === previous) return

    this.#configuration = configuration

    if (configuration.layout === previous.layout && configuration.variables === previous.variables) return

    this.renderer.setConfiguration(configuration)
    this.render()
  }

  update(configuration: TableConfiguration, data: TableArray | undefined) {
    this.#configuration = configuration
    this.renderer.setConfiguration(configuration)
    this.renderer.setData(data)
    this.render()
  }

  destroy() {
    this.renderer.destroy()
  }

  render() {
    this.renderer.render(this.#dragItem)

    if (this.#selection && !this.#exists(this.#selection)) {
      this.select(null)
    }
  }

  select(selection: TableSelection | null) {
    this.#selection = selection

    this.#drawOutline()
    this.emit('select', selection)
  }

  getSelectionArea() {
    return this.#selection ? this.#getSelectionArea(this.#selection) : undefined
  }

  reveal(selection: TableSelection) {
    const area = this.#getSelectionArea(selection)
    const host = this.#host.getBoundingClientRect()

    if (area && area.right > host.right) {
      this.#host.scrollLeft += area.right - host.right
    } else if (area && area.left < host.left) {
      this.#host.scrollLeft -= host.left - area.left
    }
  }

  getInsertPoints() {
    if (this.#dragItem) return []

    const rows = this.renderer.table.rows
    const heading = rows[1].getBoundingClientRect()
    const bottom = rows[rows.length - 1].getBoundingClientRect().bottom
    const sections = getSections(this.#configuration)
    const points = this.#getSelectionPoints()

    for (const section of sections.filter((entry) => entry.columns.length === 0)) {
      const slot = rows[1].cells[this.#getShownIndexes({ type: 'section', id: section.id })[0]].getBoundingClientRect()

      points.push({
        label: 'add_column',
        x: (slot.left + slot.right) / 2,
        y: (heading.top + heading.bottom) / 2,
        line: {
          top: heading.top,
          height: bottom - heading.top
        },
        sectionId: section.id,
        position: 0
      })
    }

    const last = sections[sections.length - 1]

    if (!this.#selection && last.columns.length > 0) {
      points.push({
        label: 'add_column',
        x: Math.min(heading.right, this.#host.getBoundingClientRect().right),
        y: (heading.top + heading.bottom) / 2,
        line: null,
        sectionId: last.id,
        position: last.columns.length
      })
    }

    return this.#placePoints(points)
  }

  #getSelectionPoints(): TableInsertPoint[] {
    const selection = this.#selection
    const area = selection ? this.#getSelectionArea(selection) : undefined
    if (!selection || !area) return []

    const row = this.renderer.table.rows[selection.type === 'section' ? 0 : 1].getBoundingClientRect()
    const y = (row.top + row.bottom) / 2

    if (selection.type === 'section') {
      const index = this.#getSectionIndex(selection.id)

      return [
        { label: 'insert_section_left', x: area.left, y, line: null, sectionId: null, position: index },
        { label: 'insert_section_right', x: area.right, y, line: null, sectionId: null, position: index + 1 }
      ]
    }

    const section = findSectionOf(this.#configuration, selection.id) as TableSection
    const index = section.columns.findIndex((column) => column.id === selection.id)

    return [
      { label: 'insert_column_left', x: area.left, y, line: null, sectionId: section.id, position: index },
      { label: 'insert_column_right', x: area.right, y, line: null, sectionId: section.id, position: index + 1 }
    ]
  }

  #placePoints(points: TableInsertPoint[]): TableInsertPoint[] {
    const host = this.#host.getBoundingClientRect()

    return points
      .filter((point) => point.x >= host.left - 1 && point.x <= host.right + 1 && point.y >= 61)
      .map((point) => ({
        ...point,
        x: Math.max(12, point.x) - host.left,
        y: point.y - host.top,
        line: point.line && { top: point.line.top - host.top, height: point.line.height }
      }))
  }

  #exists(selection: TableSelection) {
    if (selection.type === 'section') {
      return findSection(this.#configuration, selection.id) !== undefined
    }

    return findColumn(this.#configuration, selection.id) !== undefined
  }

  #getShownIndexes(item: TableItem) {
    return this.renderer.shownColumns.flatMap((shown, index) => (this.renderer.belongsTo(shown, item) ? [index] : []))
  }

  #findShown(cellIndex: number, rowIndex: number) {
    const columns = this.renderer.shownColumns

    return rowIndex === 1 ? columns[cellIndex] : (columns.find((shown) => cellIndex >= shown.start && cellIndex < shown.start + shown.span) as ShownColumn)
  }

  #getShownCells(row: HTMLTableRowElement, index: number) {
    const shown = this.renderer.shownColumns[index]

    return row.rowIndex === 1 ? [row.cells[index]] : Array.from(row.cells).slice(shown.start, shown.start + shown.span)
  }

  #getSectionIndex(id: number) {
    return this.renderer.shownSections.findIndex((section) => section.id === id)
  }

  #getItemArea(item: TableItem) {
    const rows = this.renderer.table.rows
    const indexes = this.#getShownIndexes(item)
    if (indexes.length === 0) return undefined

    const first = rows[1].cells[indexes[0]].getBoundingClientRect()
    const last = rows[1].cells[indexes[indexes.length - 1]].getBoundingClientRect()
    const top = item.type === 'section' ? rows[0].getBoundingClientRect().top : first.top

    return new DOMRect(first.left, top, last.right - first.left, rows[rows.length - 1].getBoundingClientRect().bottom - top)
  }

  #place(element: HTMLElement, area: Rectangle) {
    const origin = this.#host.getBoundingClientRect()

    element.style.left = `${area.left - origin.left + this.#host.scrollLeft}px`
    element.style.top = `${area.top - origin.top + this.#host.scrollTop}px`
    element.style.width = `${area.right - area.left}px`
    element.style.height = `${area.bottom - area.top}px`
  }

  #getSelectionArea(selection: TableSelection) {
    const rows = this.renderer.table.rows

    if (selection.type === 'section') {
      return rows[0].cells[this.#getSectionIndex(selection.id)]?.getBoundingClientRect()
    }

    const indexes = this.#getShownIndexes({ type: 'column', id: selection.id })
    if (indexes.length === 0) return undefined

    const first = rows[1].cells[indexes[0]].getBoundingClientRect()
    const last = rows[1].cells[indexes[indexes.length - 1]].getBoundingClientRect()
    const bottom = rows.length > 2 ? rows[rows.length - 1].getBoundingClientRect().bottom : first.bottom

    return new DOMRect(first.left, first.top, last.right - first.left, bottom - first.top)
  }

  #drawOutline() {
    const area = this.#selection ? this.#getSelectionArea(this.#selection) : undefined

    this.#outline.hidden = !area || this.#dragItem !== null

    if (area) {
      this.#place(this.#outline, area)
    }
  }

  #getCell(event: MouseEvent) {
    const cell = (event.target as HTMLElement).closest('td')

    return cell && cell.closest('table') === this.renderer.table ? cell : undefined
  }

  #getItem(cell: HTMLTableCellElement): TableItem {
    const rowIndex = (cell.parentElement as HTMLTableRowElement).rowIndex

    if (rowIndex === 0) {
      return { type: 'section', id: this.renderer.shownSections[cell.cellIndex].id }
    }

    const shown = this.#findShown(cell.cellIndex, rowIndex)

    if (!shown.column) {
      return { type: 'section', id: shown.section.id }
    }

    return { type: 'column', id: shown.column.id }
  }

  #select(event: MouseEvent) {
    const cell = this.#getCell(event)

    if (cell) {
      this.select(this.#getItem(cell))
    }
  }

  #openMenu(event: MouseEvent) {
    const cell = this.#getCell(event)
    if (!cell) return

    event.preventDefault()

    this.emit('menu', {
      item: this.#getItem(cell),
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
    if (event.button !== 0 || !cell) return

    const rowIndex = (cell.parentElement as HTMLTableRowElement).rowIndex
    const item = this.#getItem(cell)

    if (item.type === 'section' ? rowIndex !== 0 || getSections(this.#configuration).length < 2 : rowIndex !== 1) return

    this.#drag(event, {
      start: () => {
        const ghost = this.#cloneItem(item)

        this.#dragItem = item
        this.render()

        return ghost
      },
      move: (x) => this.#moveItem(item, x),
      drop: () => this.#finishDrag(item)
    })
  }

  #drag(event: PointerEvent, handlers: DragHandlers) {
    event.preventDefault()

    const startX = event.clientX
    const startY = event.clientY

    let ghost: HTMLElement | undefined
    let offsetX = 0
    let offsetY = 0
    let pointerX = startX
    let pointerY = startY
    let frame = 0

    const scroll = () => {
      const area = this.#host.getBoundingClientRect()
      const before = this.#host.scrollLeft

      if (pointerY >= area.top && pointerY <= area.bottom && pointerX >= area.left && pointerX <= area.right) {
        if (pointerX < area.left + 40) {
          this.#host.scrollLeft -= 12
        } else if (pointerX > area.right - 40) {
          this.#host.scrollLeft += 12
        }
      }

      if (this.#host.scrollLeft !== before) {
        handlers.move(pointerX)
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

      ghost.style.left = `${pointerX - offsetX}px`
      ghost.style.top = `${pointerY - offsetY}px`

      handlers.move(pointerX)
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
    this.#dragItem = null
    this.render()
    this.select(item)
    this.emit('change', this.#configuration)
  }

  #moveItem(item: TableItem, x: number) {
    if (item.type === 'section') {
      this.#shuffle(moveSection(this.#configuration, item.id, this.#findSectionTarget(x)))
    } else {
      const target = this.#findColumnTarget(x)

      this.#shuffle(moveColumn(this.#configuration, item.id, target.sectionId, target.position))
    }
  }

  #findSectionTarget(x: number) {
    return Array.from(this.renderer.table.rows[0].cells).filter((cell) => this.#getCenter(cell, cell) < x).length
  }

  #findColumnTarget(x: number) {
    const columns = this.renderer.shownColumns
    const cells = Array.from(this.renderer.table.rows[1].cells)
    const found = cells.findIndex((cell) => this.#getLeft(cell) + cell.offsetWidth >= x)
    const section = columns[found === -1 ? cells.length - 1 : found].section

    return {
      sectionId: section.id,
      position: section.columns.filter((column) => {
        const indexes = this.#getShownIndexes({ type: 'column', id: column.id })

        return this.#getCenter(cells[indexes[0]], cells[indexes[indexes.length - 1]]) < x
      }).length
    }
  }

  #shuffle(next: TableConfiguration) {
    if (this.#getOrder(next) === this.#getOrder(this.#configuration)) return

    const lefts = this.#measure()

    this.#configuration = next
    this.renderer.setConfiguration(next)
    this.render()

    const rows = Array.from(this.renderer.table.rows)

    getSections(next).forEach((section, index) => this.#slide([rows[0].cells[index]], lefts.get(`section-${section.id}`)))
    this.renderer.shownColumns.forEach((shown, index) =>
      this.#slide(
        rows.slice(1).flatMap((row) => this.#getShownCells(row, index)),
        lefts.get(this.#getShownKey(shown))
      )
    )
  }

  #getOrder(configuration: TableConfiguration) {
    return getSections(configuration)
      .map((section) => `${section.id}:${section.columns.map((column) => column.id).join(',')}`)
      .join('|')
  }

  #getShownKey(shown: ShownColumn) {
    return shown.column ? `column-${shown.column.id}-${shown.copy}` : `empty-${shown.section.id}`
  }

  #measure() {
    const rows = this.renderer.table.rows
    const lefts = new Map<string, number>()

    getSections(this.#configuration).forEach((section, index) => lefts.set(`section-${section.id}`, rows[0].cells[index].getBoundingClientRect().left))
    this.renderer.shownColumns.forEach((shown, index) => lefts.set(this.#getShownKey(shown), rows[1].cells[index].getBoundingClientRect().left))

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
    return this.renderer.table.getBoundingClientRect().left + cell.offsetLeft
  }

  #getCenter(first: HTMLTableCellElement, last: HTMLTableCellElement) {
    return (this.#getLeft(first) + this.#getLeft(last) + last.offsetWidth) / 2
  }

  #cloneItem(item: TableItem) {
    const area = this.#getItemArea(item) as DOMRect
    const indexes = this.#getShownIndexes(item)
    const table = this.renderer.table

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
    ghost.style.fontFamily = getTableContent(this.#configuration).settings.table.font ?? ''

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
}
