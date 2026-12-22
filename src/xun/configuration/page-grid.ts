import type { GridArea, GridAxis, PageGridRow, TableBox, TablePage } from './types'

export function getPageGridRows(page: TablePage, editing: boolean) {
  const tables = new Set(page.tables.map((table) => table.row))
  const rows: PageGridRow[] = []

  function addSpare(row: number) {
    if (!editing || rows.at(-1)?.spare) return

    rows.push({
      row,
      spare: true,
      table: false
    })
  }

  addSpare(0)

  for (let row = 0; row < page.rows.length; row++) {
    const table = tables.has(row)

    if (table) {
      addSpare(row)
    }

    rows.push({
      row,
      spare: false,
      table
    })

    if (table) {
      addSpare(row + 1)
    }
  }

  addSpare(page.rows.length)

  return rows
}

export function getRowsBetweenTables(rows: PageGridRow[], index: number) {
  let first = index
  let last = index

  while (first > 0 && !rows[first - 1].table) {
    first--
  }

  while (last < rows.length - 1 && !rows[last + 1].table) {
    last++
  }

  return {
    first,
    last
  }
}

export function addSpareRows(page: TablePage, rows: PageGridRow[], first: number, last: number) {
  let next = page

  for (let index = last; index >= first; index--) {
    if (rows[index].spare) {
      next = insertPageRow(next, rows[index].row)
    }
  }

  return {
    page: next,
    row: rows[first].row
  }
}

function shiftBoxesForInsert(boxes: TableBox[], axis: GridAxis, index: number) {
  const span = `${axis}s` as const

  return boxes.map(function (box): TableBox {
    if (box[axis] >= index) {
      return {
        ...box,
        [axis]: box[axis] + 1
      }
    } else if (box[axis] + box[span] > index) {
      return {
        ...box,
        [span]: box[span] + 1
      }
    }

    return box
  })
}

function shiftBoxesForRemove(boxes: TableBox[], axis: GridAxis, index: number) {
  const span = `${axis}s` as const

  return boxes.flatMap(function (box): TableBox[] {
    if (box[axis] > index) {
      return [
        {
          ...box,
          [axis]: box[axis] - 1
        }
      ]
    } else if (box[axis] + box[span] <= index) {
      return [box]
    } else if (box[span] === 1) {
      return []
    }

    return [
      {
        ...box,
        [span]: box[span] - 1
      }
    ]
  })
}

export function insertPageRow(page: TablePage, index: number): TablePage {
  return {
    ...page,
    rows: [...page.rows.slice(0, index), page.newRowHeight, ...page.rows.slice(index)],
    boxes: shiftBoxesForInsert(page.boxes, 'row', index),
    tables: page.tables.map((table) =>
      table.row >= index
        ? {
            ...table,
            row: table.row + 1
          }
        : table
    )
  }
}

export function removePageRow(page: TablePage, index: number): TablePage {
  if (page.tables.some((table) => table.row === index)) return page

  return {
    ...page,
    rows: page.rows.filter((height, row) => row !== index),
    boxes: shiftBoxesForRemove(page.boxes, 'row', index),
    tables: page.tables.map((table) =>
      table.row > index
        ? {
            ...table,
            row: table.row - 1
          }
        : table
    )
  }
}

export function setPageRowHeight(page: TablePage, index: number, height: number): TablePage {
  return {
    ...page,
    rows: page.rows.map((entry, row) => (row === index ? height : entry))
  }
}

function getAverageShare(page: TablePage) {
  return page.columns.reduce((sum, share) => sum + share, 0) / page.columns.length
}

export function insertPageColumn(page: TablePage, index: number): TablePage {
  return {
    ...page,
    columns: [...page.columns.slice(0, index), getAverageShare(page), ...page.columns.slice(index)],
    boxes: shiftBoxesForInsert(page.boxes, 'column', index)
  }
}

export function removePageColumn(page: TablePage, index: number): TablePage {
  if (page.columns.length <= 1) return page

  return {
    ...page,
    columns: page.columns.filter((share, column) => column !== index),
    boxes: shiftBoxesForRemove(page.boxes, 'column', index)
  }
}

export function setPageColumnCount(page: TablePage, count: number): TablePage {
  let next = page

  while (next.columns.length < count) {
    next = insertPageColumn(next, next.columns.length)
  }

  while (next.columns.length > Math.max(1, count)) {
    next = removePageColumn(next, next.columns.length - 1)
  }

  return next
}

export function setColumnShare(page: TablePage, index: number, share: number): TablePage {
  const total = page.columns[index] + page.columns[index + 1]
  const left = Math.min(total, Math.max(0, share))

  return {
    ...page,
    columns: page.columns.map((entry, column) => (column === index ? left : column === index + 1 ? total - left : entry))
  }
}

export function addBox(page: TablePage, box: TableBox): TablePage {
  return {
    ...page,
    boxes: [...page.boxes, box]
  }
}

export function placeBox(page: TablePage, id: number, area: GridArea): TablePage {
  return {
    ...page,
    boxes: page.boxes.map((box) =>
      box.id === id
        ? {
            ...box,
            column: area.column,
            row: area.row,
            columns: area.columns,
            rows: area.rows
          }
        : box
    )
  }
}

export function removeBox(page: TablePage, id: number): TablePage {
  return {
    ...page,
    boxes: page.boxes.filter((box) => box.id !== id)
  }
}

export function bringToFront(page: TablePage, id: number): TablePage {
  return {
    ...page,
    boxes: [...page.boxes.filter((box) => box.id !== id), ...page.boxes.filter((box) => box.id === id)]
  }
}

export function sendToBack(page: TablePage, id: number): TablePage {
  return {
    ...page,
    boxes: [...page.boxes.filter((box) => box.id === id), ...page.boxes.filter((box) => box.id !== id)]
  }
}
