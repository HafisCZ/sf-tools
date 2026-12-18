import type { Grid, GridAxis, GridSide, GridSlot, GridTrack, GridTrackSize } from './types'

export function createTrack(size: GridTrackSize = 'fit'): GridTrack {
  return {
    size,
    pixels: null
  }
}

export function createGrid<TContent>(content: TContent): Grid<TContent> {
  return {
    columns: [createTrack('fill')],
    rows: [createTrack()],
    columnGap: 0,
    rowGap: 0,
    slots: [
      {
        id: 1,
        column: 0,
        row: 0,
        columns: 1,
        rows: 1,
        content
      }
    ]
  }
}

function getSlotAt<TContent>(grid: Grid<TContent>, column: number, row: number) {
  return grid.slots.find((slot) => column >= slot.column && column < slot.column + slot.columns && row >= slot.row && row < slot.row + slot.rows)
}

function getSlotOnAxis<TContent>(grid: Grid<TContent>, axis: GridAxis, along: number, across: number) {
  return axis === 'column' ? getSlotAt(grid, along, across) : getSlotAt(grid, across, along)
}

function getNextId<TContent>(grid: Grid<TContent>) {
  return Math.max(0, ...grid.slots.map((slot) => slot.id)) + 1
}

export function addSlot<TContent>(grid: Grid<TContent>, id: number, side: GridSide, create: () => TContent) {
  const slot = grid.slots.find((candidate) => candidate.id === id)
  if (!slot) return undefined

  const axis: GridAxis = side === 'left' || side === 'right' ? 'column' : 'row'
  const across: GridAxis = axis === 'column' ? 'row' : 'column'
  const tracks = `${axis}s` as const
  const before = side === 'left' || side === 'top'
  const index = before ? slot[axis] : slot[axis] + slot[tracks]

  grid[tracks].splice(index, 0, createTrack())

  for (const other of grid.slots) {
    if (other[axis] >= index) {
      other[axis]++
    } else if (other[axis] + other[tracks] > index) {
      other[tracks]++
    }
  }

  const added: GridSlot<TContent> = {
    ...slot,
    id: getNextId(grid),
    [axis]: index,
    [tracks]: 1,
    content: create()
  }

  grid.slots.push(added)

  for (let position = 0; position < grid[`${across}s` as const].length; position++) {
    if (getSlotOnAxis(grid, axis, index, position)) continue

    const neighbour = getSlotOnAxis(grid, axis, before ? index + 1 : index - 1, position)
    if (!neighbour) continue

    if (before) {
      neighbour[axis]--
    }

    neighbour[tracks]++
  }

  return added.id
}

export function removeSlot<TContent>(grid: Grid<TContent>, id: number, create: () => TContent) {
  const slot = grid.slots.find((candidate) => candidate.id === id)
  if (!slot || grid.slots.length <= 1) return undefined

  grid.slots = grid.slots.filter((candidate) => candidate.id !== id)

  const taker = takeRoom(grid, slot)
  if (!taker) {
    grid.slots.push({
      ...slot,
      id: getNextId(grid),
      content: create()
    })
  }

  for (const axis of ['column', 'row'] as const) {
    foldTracks(grid, axis)
  }

  return taker?.id ?? grid.slots[grid.slots.length - 1].id
}

function takeRoom<TContent>(grid: Grid<TContent>, place: GridSlot<TContent>) {
  const sameRows = (slot: GridSlot<TContent>) => slot.row === place.row && slot.rows === place.rows
  const sameColumns = (slot: GridSlot<TContent>) => slot.column === place.column && slot.columns === place.columns

  const left = grid.slots.find((slot) => sameRows(slot) && slot.column + slot.columns === place.column)
  const right = grid.slots.find((slot) => sameRows(slot) && slot.column === place.column + place.columns)
  const sideways = left ?? right

  if (sideways) {
    sideways.column = Math.min(sideways.column, place.column)
    sideways.columns += place.columns

    return sideways
  }

  const above = grid.slots.find((slot) => sameColumns(slot) && slot.row + slot.rows === place.row)
  const below = grid.slots.find((slot) => sameColumns(slot) && slot.row === place.row + place.rows)
  const upright = above ?? below

  if (upright) {
    upright.row = Math.min(upright.row, place.row)
    upright.rows += place.rows
  }

  return upright
}

function foldTracks<TContent>(grid: Grid<TContent>, axis: GridAxis) {
  const tracks = `${axis}s` as const

  for (let index = grid[tracks].length - 1; index > 0; index--) {
    if (grid.slots.some((slot) => slot[axis] === index)) continue

    grid[tracks].splice(index, 1)

    for (const slot of grid.slots) {
      if (slot[axis] > index) {
        slot[axis]--
      } else if (slot[axis] + slot[tracks] > index) {
        slot[tracks]--
      }
    }
  }
}

export function getTemplate(tracks: GridTrack[]) {
  return tracks.map((track) => (track.size === 'fill' ? 'minmax(0, 1fr)' : track.size === 'fixed' ? `${track.pixels ?? 0}px` : 'max-content')).join(' ')
}
