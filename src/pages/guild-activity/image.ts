import { createCanvas, getGridHeight, type CanvasGrid, type CanvasGridCell, type CanvasGridColumn, type CanvasGridRow } from '@utils/canvas'
import { formatDate, formatSpacedNumber, formatWorldName } from '@utils/formatting'
import { ICONS, type IconName } from '@utils/icons'
import { type useLocalize } from '@utils/localization'
import { sum, toArray } from '@utils/utils'
import { type GroupModel } from '~/core/models/group'
import { type BattlesTableData, type HellevatorTableData, type TableCell, type TableDay, type TableRow } from './guild-activity'

type ImageColumn = CanvasGridColumn & {
  width: number
}

type ImageTable = {
  group: GroupModel
  turnout: number | undefined
  values: {
    text: string
    label: string
  }[]
  days: TableDay[]
  rows: TableRow<unknown>[]
  memberLabel: string
  totalLabel: string
  footerLabel: string
  footerTotal: string
  columns: ImageColumn[]
  header: (CanvasGridCell | null)[]
  cells: (CanvasGridCell | null)[][]
  footer: (CanvasGridCell | null)[]
  images: string[]
}

const FONTS = {
  text: '300 16px Roboto',
  small: '300 11.2px Roboto',
  enemy: '300 15px Roboto',
  name: 'bold 26px Lato',
  world: 'bold 14px Lato',
  turnout: 'bold 28px Lato',
  value: 'bold 18px Lato',
  label: '12px Lato'
}

const ruler = document.createElement('canvas').getContext('2d')!

function measure(font: string, texts: string[]) {
  ruler.font = font

  return Math.ceil(Math.max(...texts.map((text) => ruler.measureText(text).width)))
}

function createCell(cell: TableCell, height: number, values: Partial<CanvasGridCell> = {}): CanvasGridCell {
  return {
    lines: [{ height, items: [{ text: cell.text, font: FONTS.text, color: cell.color ?? (cell.empty ? 'rgb(255 255 255 / 0.55)' : '#ffffff') }] }],
    background: cell.background,
    ...values
  }
}

async function drawTable(table: ImageTable) {
  const columns: ImageColumn[] = [{ width: 28 + measure(FONTS.text, [table.memberLabel, table.footerLabel, ...table.rows.map((row) => row.name)]), align: 'center', divider: '#ffffff' }, { width: Math.max(100, 14 + measure(FONTS.text, [table.totalLabel])), align: 'center', divider: '#ffffff' }, ...table.columns]

  const missingWidth = measure(FONTS.name, [table.group.Name]) + 180 + 130 * table.values.length - sum(columns.map((column) => column.width))

  if (missingWidth > 0) {
    for (const column of columns) {
      column.width += Math.ceil(missingWidth / columns.length)
    }
  }

  const width = sum(columns.map((column) => column.width))
  const line: CanvasGridRow = { cells: [{ lines: [{ height: 2, items: [] }], background: '#ffffff', colSpan: columns.length }] }

  const header: CanvasGrid = {
    columns,
    rows: [
      {
        cells: [createCell({ text: table.memberLabel }, 20, { rowSpan: 2 }), createCell({ text: table.totalLabel }, 20, { rowSpan: 2 }), ...table.days.flatMap((day) => [createCell({ text: day.label }, 32, { colSpan: day.columns, align: 'center' }), ...Array.from({ length: day.columns - 1 }, () => null)])]
      },
      { cells: [null, null, ...table.header], padding: { bottom: 5 } },
      line
    ],
    padding: { top: 56 }
  }
  const body: CanvasGrid = {
    columns: columns.map((column) => ({ ...column, background: '#1b1c1d' })),
    rows: table.rows.map((row, index) => ({ cells: [createCell({ text: row.name }, 30), createCell(row.total, 30), ...table.cells[index]] })),
    padding: { top: getGridHeight(header) }
  }
  const footer: CanvasGrid = {
    columns,
    rows: [line, { cells: [createCell({ text: table.footerLabel }, 34), createCell({ text: table.footerTotal }, 34), ...table.footer] }],
    padding: { top: getGridHeight(body) }
  }

  const canvas = await createCanvas({ width, height: getGridHeight(footer), background: '#141414', fonts: Object.values(FONTS), images: table.images })

  canvas.drawGrid(header)
  canvas.drawGrid(body)
  canvas.drawGrid(footer)

  const nameWidth = canvas.drawText(table.group.Name, { x: 14, top: 8, lineHeight: 40, font: FONTS.name, color: '#ffffff' })

  canvas.drawText(formatWorldName(table.group.Data.prefix).toUpperCase(), { x: 22 + nameWidth, top: 12, lineHeight: 40, font: FONTS.world, color: '#7fc8e0' })

  let right = width - 14

  if (table.turnout !== undefined) {
    right -= canvas.drawText(`${Math.round(100 * table.turnout)}%`, { x: right, top: 12, lineHeight: 32, font: FONTS.turnout, color: '#ffffff', align: 'right' }) + 28
  }

  for (const value of table.values) {
    right -= Math.max(canvas.measureText(value.text, FONTS.value), canvas.measureText(value.label, FONTS.label))

    canvas.drawText(value.text, { x: right, top: 9, lineHeight: 22, font: FONTS.value, color: '#ffffff' })
    canvas.drawText(value.label, { x: right, top: 31, lineHeight: 16, font: FONTS.label, color: 'rgb(255 255 255 / 0.6)' })

    right -= 28
  }

  return canvas.toBlob()
}

export function drawHellevator(group: GroupModel, table: HellevatorTableData, localize: ReturnType<typeof useLocalize>) {
  const values = []

  if (table.tokens) {
    values.push({ text: formatSpacedNumber(table.tokens), label: localize('hellevator.tokens') })
  }

  if (table.rank) {
    values.push({ text: `#${table.rank}`, label: localize('hellevator.rank') })
  }

  function createCells(cells: TableCell[], height: number) {
    return cells.flatMap((cell, index): (CanvasGridCell | null)[] => {
      if (!table.columns[index].hasDifference) return [createCell(cell, height)]

      if (cell.empty) return [createCell(cell, height, { colSpan: 2, align: 'center' }), null]

      return [createCell(cell, height), { lines: [{ height, padding: 4, items: [{ text: cell.difference ?? '', font: FONTS.small, color: '#ffffff' }] }], background: cell.background }]
    })
  }

  return drawTable({
    group,
    turnout: table.turnout,
    values,
    days: table.days,
    rows: table.rows,
    memberLabel: localize('member'),
    totalLabel: localize('hellevator.attacks'),
    footerLabel: localize('average'),
    footerTotal: table.averageAttacks,
    columns: table.columns.flatMap((column, index): ImageColumn[] => {
      const cells = [...table.rows.map((row) => row.cells[index]), table.averages[index]]
      const divider = column.last ? '#ffffff' : undefined
      const labelWidth = 14 + measure(FONTS.text, [localize(`hellevator.${column.field}`)])
      const textWidth =
        7 +
        measure(
          FONTS.text,
          cells.map((cell) => cell.text)
        )
      const differenceWidth = column.hasDifference
        ? 11 +
          measure(
            FONTS.small,
            cells.map((cell) => cell.difference ?? '')
          )
        : 7
      const space = Math.max(0, column.width - textWidth - differenceWidth, labelWidth - textWidth - differenceWidth)

      if (!column.hasDifference) return [{ width: textWidth + differenceWidth + space, align: 'center', divider }]

      return [
        { width: textWidth + Math.ceil(space / 2), align: 'right' },
        { width: differenceWidth + Math.floor(space / 2), align: 'left', divider }
      ]
    }),
    header: table.columns.flatMap((column) => {
      const cell = createCell({ text: localize(`hellevator.${column.field}`) }, 20, { colSpan: column.hasDifference ? 2 : 1, align: 'center' })

      return column.hasDifference ? [cell, null] : [cell]
    }),
    cells: table.rows.map((row) => createCells(row.cells, 30)),
    footer: createCells(table.averages, 34),
    images: []
  })
}

export function drawBattles(group: GroupModel, table: BattlesTableData, localize: ReturnType<typeof useLocalize>) {
  const enemyHeight = measure(
    FONTS.enemy,
    table.columns.map((column) => column.battle?.enemy ?? '')
  )
  const joinedIcon = getIconUrl('check', '#7ccf8b')
  const missedIcon = getIconUrl('xmark', '#ffffff')

  return drawTable({
    group,
    turnout: table.turnout,
    values: [],
    days: table.days,
    rows: table.rows,
    memberLabel: localize('member'),
    totalLabel: localize('battles.joined'),
    footerLabel: localize('battles.joined'),
    footerTotal: '',
    columns: table.columns.map((column) => ({ width: column.width, align: 'center', divider: column.last ? '#ffffff' : undefined })),
    header: table.columns.map((column) => {
      if (!column.battle) return createCell({ text: '-', empty: true }, 20)

      return {
        lines: [
          { height: enemyHeight, items: [{ text: column.battle.enemy, font: FONTS.enemy, color: '#ffffff', rotate: true }] },
          { height: 5, items: [] },
          { height: 20, items: [{ image: `/res/guild-activity/${column.battle.type}.webp`, width: 20, height: 20 }] },
          { height: 2, items: [] },
          { height: 14, items: [{ text: formatDate(column.battle.timestamp, false), font: FONTS.small, color: '#ffffff' }] }
        ]
      }
    }),
    cells: table.rows.map((row) =>
      row.cells.map((joined) => {
        if (joined === undefined) return createCell({ text: '-', empty: true }, 30)

        return { lines: [{ height: 30, items: [{ image: joined ? joinedIcon : missedIcon, width: 14, height: 14 }] }], background: joined ? undefined : '#a5372a' }
      })
    ),
    footer: table.columns.map((column) => createCell(column.battle ? { text: String(column.joined) } : { text: '-', empty: true }, 34)),
    images: ['/res/guild-activity/attack.webp', '/res/guild-activity/defense.webp', joinedIcon, missedIcon]
  })
}

function getIconUrl(name: IconName, color: string) {
  const icon = ICONS[name].icon
  const size = Math.max(icon[0], icon[1])
  const paths = toArray(icon[4]).map((path) => `<path fill="${color}" d="${path}"/>`)

  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${(icon[0] - size) / 2} ${(icon[1] - size) / 2} ${size} ${size}">${paths.join('')}</svg>`)}`
}
