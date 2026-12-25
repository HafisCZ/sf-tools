import { getCSSBackground } from '@utils/colors'
import { ICONS, type IconName } from '@utils/icons'
import { globalLocalize } from '@utils/localization'
import { SignalSource } from '@utils/signals'
import { captureElement } from '@utils/snapshot'
import { escapeHtml } from '@utils/utils'
import { renderLazyImages } from '~/playa/pictures'
import { type TableArray } from '~/script/table'
import { showsImage } from '~/xun/configuration/defaults'
import { getPageGridRows } from '~/xun/configuration/page-grid'
import { getFirstTable, getTables, replaceTableContent } from '~/xun/configuration/structure'
import type { PageGridRow, TableBox, TableConfiguration, TableItem, TableSides, TableVertical } from '~/xun/configuration/types'
import { TableRenderer, type ClickedSort, type TableQuery } from './renderer'

type PageRendererSignals = {
  render: []
}

const JUSTIFY: Record<TableVertical, string> = {
  top: 'flex-start',
  middle: 'center',
  bottom: 'flex-end'
}

function getIcon(name: IconName) {
  const icon = ICONS[name].icon
  const paths = Array.isArray(icon[4]) ? icon[4] : [icon[4]]

  return `<svg viewBox="0 0 ${icon[0]} ${icon[1]}" aria-hidden="true" style="height: 20px; fill: currentColor">${paths.map((path) => `<path d="${path}"></path>`).join('')}</svg>`
}

function toPixels(sides: TableSides) {
  return [sides.top, sides.right, sides.bottom, sides.left].map((side) => `${side ?? 0}px`).join(' ')
}

const SCROLLBAR_PADDING = 12
const MIN_PAGE_WIDTH = 640

export class PageRenderer extends SignalSource<PageRendererSignals> {
  root: HTMLDivElement
  tables = new Map<number, TableRenderer>()
  /**
   * Rows of the grid as they are drawn, with the spare rows while editing
   */
  gridRows: PageGridRow[] = []

  #editing: boolean
  #configuration: TableConfiguration
  #data: TableArray | undefined
  #query: TableQuery | null = null
  #resizeObserver = new ResizeObserver(() => this.#padScrollbars())

  constructor(host: HTMLElement, configuration: TableConfiguration, editing: boolean) {
    super()

    this.#configuration = configuration
    this.#editing = editing

    this.root = document.createElement('div')
    this.root.style.position = 'relative'
    this.root.style.isolation = 'isolate'
    this.root.style.display = 'grid'
    this.root.style.boxSizing = 'border-box'
    this.root.style.width = 'max-content'
    this.root.style.maxWidth = '100%'
    this.root.style.marginInline = 'auto'

    host.replaceChildren(this.root)

    this.#syncTables()
  }

  get tableRenderer() {
    const table = getFirstTable(this.#configuration)

    return this.tables.get(table.id) as TableRenderer
  }

  /**
   * First grid line of the page's own columns and rows, the size strips come before it while editing
   */
  get firstLine() {
    return this.#editing ? 2 : 1
  }

  setConfiguration(configuration: TableConfiguration) {
    this.#configuration = configuration
    this.#syncTables()

    for (const renderer of this.tables.values()) {
      renderer.setConfiguration(configuration)
    }
  }

  setData(data: TableArray | undefined) {
    this.#data = data

    for (const renderer of this.tables.values()) {
      renderer.setData(data)
    }
  }

  setQuery(query: TableQuery | null) {
    this.#query = query

    for (const renderer of this.tables.values()) {
      renderer.setQuery(query)
    }
  }

  destroy() {
    this.#resizeObserver.disconnect()

    for (const renderer of this.tables.values()) {
      renderer.destroy()
    }
  }

  static async drawImage(configuration: TableConfiguration, data: TableArray | undefined, query: TableQuery | null, scale: number, clicked: ClickedSort[] = []) {
    const host = document.createElement('div')

    host.style.position = 'fixed'
    host.style.top = '0'
    host.style.left = '-100000px'
    host.style.width = '100000px'

    document.body.append(host)

    const unstuck = getTables(configuration).reduce(
      (result, table) =>
        replaceTableContent(result, {
          ...table,
          settings: {
            ...table.settings,
            stickyHeadings: false
          }
        }),
      configuration
    )

    const page = new PageRenderer(host, unstuck, false)

    try {
      page.setData(data)
      page.setQuery(query)
      page.tableRenderer.setClicked(clicked)
      page.render()

      for (const renderer of page.tables.values()) {
        renderer.drawAllRows()
      }

      await document.fonts.ready
      await renderLazyImages(page.root, scale)
      await Promise.all(Array.from(page.root.querySelectorAll('img'), (image) => image.decode().catch(() => undefined)))

      return await captureElement(page.root, scale)
    } finally {
      page.destroy()
      host.remove()
    }
  }

  toImage() {
    return PageRenderer.drawImage(this.#configuration, this.#data, this.#query, 2, this.tableRenderer.clicked)
  }

  render(draggedItem: TableItem | null = null) {
    const scrolls = [...this.tables.values()].map((renderer) => ({
      renderer,
      left: renderer.host.scrollLeft,
      top: renderer.host.scrollTop
    }))

    this.#buildPage()

    for (const scroll of scrolls) {
      scroll.renderer.render(draggedItem)
      scroll.renderer.host.scrollLeft = scroll.left
      scroll.renderer.host.scrollTop = scroll.top
    }

    this.#stylePage()
    this.#padScrollbars()

    void renderLazyImages(this.root)

    const bottom = this.root.getBoundingClientRect().bottom

    for (const renderer of this.tables.values()) {
      renderer.applyStickyRows(Math.max(0, bottom - renderer.host.getBoundingClientRect().bottom))
    }

    this.emit('render')
  }

  getBoxElement(id: number) {
    return this.root.querySelector<HTMLElement>(`:scope > [data-box="${id}"]`) ?? undefined
  }

  /**
   * Size strip of a column or of a row as it is drawn, only while editing
   */
  getStripElement(axis: 'column' | 'row', index: number) {
    return this.root.querySelector<HTMLElement>(`:scope > [data-strip-${axis}="${index}"]`) ?? undefined
  }

  /**
   * Index of the drawn row the page row is in
   */
  getGridRowIndex(row: number) {
    return this.gridRows.findIndex((entry) => !entry.spare && entry.row === row)
  }

  #syncTables() {
    const tables = getTables(this.#configuration)

    for (const [id, renderer] of this.tables) {
      if (!tables.some((table) => table.id === id)) {
        this.#resizeObserver.unobserve(renderer.host)
        renderer.destroy()
        this.tables.delete(id)
      }
    }

    for (const table of tables) {
      if (this.tables.has(table.id)) continue

      const host = document.createElement('div')

      host.className = 'relative overflow-x-auto'

      this.#resizeObserver.observe(host)

      const renderer = new TableRenderer(host, this.#configuration, this.#editing, table.id)

      renderer.setData(this.#data)
      renderer.setQuery(this.#query)
      renderer.subscribe('render', () => this.emit('render'))

      this.tables.set(table.id, renderer)
    }
  }

  #buildPage() {
    const page = this.#configuration.page
    const children: HTMLElement[] = []

    this.gridRows = getPageGridRows(page, this.#editing)

    if (this.#editing) {
      page.columns.forEach((share, column) => children.push(this.#createMarkedElement('stripColumn', column)))
      this.gridRows.forEach((row, index) => children.push(this.#createMarkedElement('stripRow', index)))

      this.gridRows.forEach((row, index) => {
        if (row.table) return

        page.columns.forEach((share, column) => {
          const cell = this.#createMarkedElement('cell', column)

          cell.dataset.row = String(index)
          children.push(cell)
        })
      })
    }

    for (const box of page.boxes) {
      children.push(this.#createMarkedElement('box', box.id))
    }

    for (const table of page.tables) {
      const renderer = this.tables.get(table.id)

      if (renderer) {
        renderer.host.dataset.table = String(table.id)
        children.push(renderer.host)
      }
    }

    this.root.replaceChildren(...children)
  }

  #createMarkedElement(name: string, value: number) {
    const element = document.createElement('div')

    element.dataset[name] = String(value)

    return element
  }

  #stylePage() {
    const page = this.#configuration.page
    const firstLine = this.firstLine
    const strip = this.#editing ? ['14px'] : []
    const columns = page.columns.map((share) => `minmax(0, ${share}fr)`)
    const rows = this.gridRows.map((row) => (row.table ? 'auto' : `${row.spare ? page.newRowHeight : page.rows[row.row]}px`))
    const style = this.root.style

    style.gridTemplateColumns = [...strip, ...columns].join(' ')
    style.gridTemplateRows = [...strip, ...rows].join(' ')
    style.gap = `${page.rowGap}px ${page.columnGap}px`
    style.padding = toPixels(page.padding)
    style.minWidth = this.#editing || page.boxes.length > 0 ? `min(100%, ${MIN_PAGE_WIDTH}px)` : ''
    style.background = page.background.dynamic ? getCSSBackground(this.tableRenderer.evaluateTable(page.background.expression)) : (page.background.value ?? '')

    if (this.#editing) {
      this.#styleEditingGrid()
    }

    for (const table of page.tables) {
      const host = this.tables.get(table.id)?.host

      if (host) {
        host.style.gridArea = `${this.getGridRowIndex(table.row) + firstLine} / ${firstLine} / span 1 / -1`
        host.style.minWidth = '0'
      }
    }

    page.boxes.forEach((box, order) => {
      const element = this.getBoxElement(box.id)

      if (element) {
        this.#drawBox(element, box, order)
      }
    })
  }

  #styleEditingGrid() {
    const firstLine = this.firstLine

    for (const element of this.root.querySelectorAll<HTMLElement>(':scope > [data-strip-column]')) {
      element.className = 'rounded-xs border border-white/12'
      element.style.gridArea = `1 / ${Number(element.dataset.stripColumn) + firstLine}`
    }

    for (const element of this.root.querySelectorAll<HTMLElement>(':scope > [data-strip-row]')) {
      const row = this.gridRows[Number(element.dataset.stripRow)]

      element.className = `rounded-xs border ${row.spare ? 'border-white/6' : 'border-white/12'}`
      element.style.gridArea = `${Number(element.dataset.stripRow) + firstLine} / 1`
    }

    for (const element of this.root.querySelectorAll<HTMLElement>(':scope > [data-cell]')) {
      element.className = 'rounded-xs border border-white/6'
      element.style.gridArea = `${Number(element.dataset.row) + firstLine} / ${Number(element.dataset.cell) + firstLine}`
    }
  }

  #drawBox(element: HTMLElement, box: TableBox, order: number) {
    const renderer = this.tableRenderer
    const style = box.style
    const firstLine = this.firstLine
    const shown = box.condition.root === null || !!renderer.evaluateTable(box.condition)
    const parts = [
      `grid-area: ${this.getGridRowIndex(box.row) + firstLine} / ${box.column + firstLine} / span ${box.rows} / span ${box.columns}`,
      `display: ${shown || this.#editing ? 'flex' : 'none'}`,
      'flex-direction: column',
      `justify-content: ${JUSTIFY[style.alignment.vertical ?? 'middle']}`,
      `text-align: ${style.alignment.horizontal ?? 'left'}`,
      'position: relative',
      `z-index: ${order + 1}`,
      'min-width: 0',
      'overflow: hidden',
      renderer.getBoxStyle(style, box.background, box.borders)
    ]

    if (!shown) {
      parts.push('opacity: 0.35')
    }

    element.className = this.#editing ? 'rounded-xs outline outline-white/15 -outline-offset-1' : ''
    element.style.cssText = parts.join('; ')
    element.innerHTML = this.#getBoxHtml(box)

    const image = element.querySelector('img')

    if (image && box.fit === 'size') {
      image.style.maxHeight = '100%'
    }
  }

  #getBoxHtml(box: TableBox) {
    const html = this.tableRenderer.renderBoxContent(box)

    if (showsImage(box)) {
      const shown = html || (this.#editing ? `<span style="display: inline-flex; opacity: 0.4">${getIcon('image')}</span>` : '')

      return `<div style="min-height: 0; line-height: 0">${shown}</div>`
    }

    const shown = html || (this.#editing ? `<span style="opacity: 0.4">${escapeHtml(globalLocalize('tables.text'))}</span>` : '')

    return `<div>${shown}</div>`
  }

  #padScrollbars() {
    for (const renderer of this.tables.values()) {
      const host = renderer.host

      host.style.paddingBottom = host.scrollWidth > host.clientWidth ? `${SCROLLBAR_PADDING}px` : ''
    }
  }
}
