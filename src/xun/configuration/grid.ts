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

  const taker = growNeighbors(grid, slot)
  if (!taker) {
    grid.slots.push({
      ...slot,
      id: getNextId(grid),
      content: create()
    })
  }

  for (const axis of ['column', 'row'] as const) {
    const removed = taker ? Array.from({ length: slot[`${axis}s`] }, (_, offset) => slot[axis] + offset) : []

    removeUnusedTracks(grid, axis, new Set(removed))
  }

  return taker?.id ?? grid.slots[grid.slots.length - 1].id
}

export function addTrack<TContent>(grid: Grid<TContent>, axis: GridAxis, index: number, create: () => TContent) {
  const tracks = `${axis}s` as const
  const across: GridAxis = axis === 'column' ? 'row' : 'column'
  const neighbour = Math.max(0, index - 1)
  const beside = grid.slots.filter((slot) => slot[axis] <= neighbour && neighbour < slot[axis] + slot[tracks])
  const added: GridSlot<TContent>[] = []

  let nextId = getNextId(grid)

  grid[tracks].splice(index, 0, {
    ...grid[tracks][neighbour]
  })

  for (const slot of grid.slots) {
    if (slot[axis] >= index) {
      slot[axis]++
    } else if (slot[axis] + slot[tracks] > index) {
      slot[tracks]++
    }
  }

  for (const slot of beside) {
    if (slot[axis] < index && slot[axis] + slot[tracks] > index) continue

    const copied: GridSlot<TContent> = {
      ...slot,
      id: nextId++,
      [axis]: index,
      [tracks]: 1,
      content: create()
    }

    added.push(copied)
  }

  grid.slots.push(...added)

  return added.sort((a, b) => a[across] - b[across]).at(0)?.id
}

export function addSpanningSlot<TContent>(grid: Grid<TContent>, side: GridSide, create: () => TContent) {
  const axis: GridAxis = side === 'left' || side === 'right' ? 'column' : 'row'
  const before = side === 'left' || side === 'top'
  const index = before ? 0 : grid[`${axis}s`].length

  grid[`${axis}s`].splice(index, 0, createTrack())

  if (before) {
    for (const slot of grid.slots) {
      slot[axis]++
    }
  }

  const added: GridSlot<TContent> = {
    id: getNextId(grid),
    column: axis === 'column' ? index : 0,
    row: axis === 'row' ? index : 0,
    columns: axis === 'column' ? 1 : grid.columns.length,
    rows: axis === 'row' ? 1 : grid.rows.length,
    content: create()
  }

  grid.slots.push(added)

  return added.id
}

export function splitSlot<TContent>(grid: Grid<TContent>, id: number, axis: GridAxis, create: () => TContent) {
  const slot = grid.slots.find((candidate) => candidate.id === id)
  if (!slot) return undefined

  const tracks = `${axis}s` as const
  const kept = Math.ceil(slot[tracks] / 2)
  const index = slot[axis] + kept
  const span = Math.max(1, slot[tracks] - kept)

  if (slot[tracks] === 1) {
    grid[tracks].splice(index, 0, createTrack())

    for (const other of grid.slots) {
      if (other === slot) continue

      if (other[axis] >= index) {
        other[axis]++
      } else if (other[axis] + other[tracks] >= index) {
        other[tracks]++
      }
    }
  } else {
    slot[tracks] = kept
  }

  const added: GridSlot<TContent> = {
    ...slot,
    id: getNextId(grid),
    [axis]: index,
    [tracks]: span,
    content: create()
  }

  grid.slots.push(added)

  return added.id
}

export function mergeSlots<TContent>(grid: Grid<TContent>, ids: number[]) {
  const slots = grid.slots.filter((slot) => ids.includes(slot.id)).sort((a, b) => a.row - b.row || a.column - b.column)
  if (slots.length < 2) return undefined

  const left = Math.min(...slots.map((slot) => slot.column))
  const top = Math.min(...slots.map((slot) => slot.row))
  const right = Math.max(...slots.map((slot) => slot.column + slot.columns))
  const bottom = Math.max(...slots.map((slot) => slot.row + slot.rows))
  const covered = slots.reduce((sum, slot) => sum + slot.columns * slot.rows, 0)
  if (covered !== (right - left) * (bottom - top)) return undefined

  const kept = slots[0]

  kept.column = left
  kept.row = top
  kept.columns = right - left
  kept.rows = bottom - top

  grid.slots = grid.slots.filter((slot) => slot === kept || !slots.includes(slot))

  for (const axis of ['column', 'row'] as const) {
    removeUnusedTracks(grid, axis)
  }

  return kept.id
}

function growNeighbors<TContent>(grid: Grid<TContent>, place: GridSlot<TContent>) {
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

    return upright
  }

  for (const axis of ['column', 'row'] as const) {
    for (const before of [true, false]) {
      const takers = getSlotsBeside(grid, place, axis, before)
      if (takers.length === 0) continue

      for (const slot of takers) {
        slot[axis] = Math.min(slot[axis], place[axis])
        slot[`${axis}s`] += place[`${axis}s`]
      }

      return takers[0]
    }
  }

  return undefined
}

function getSlotsBeside<TContent>(grid: Grid<TContent>, place: GridSlot<TContent>, axis: GridAxis, before: boolean) {
  const across: GridAxis = axis === 'column' ? 'row' : 'column'
  const tracks = `${axis}s` as const
  const acrossTracks = `${across}s` as const
  const edge = before ? place[axis] : place[axis] + place[tracks]

  const beside = grid.slots.filter((slot) => (before ? slot[axis] + slot[tracks] : slot[axis]) === edge && slot[across] >= place[across] && slot[across] + slot[acrossTracks] <= place[across] + place[acrossTracks])
  const covered = beside.reduce((sum, slot) => sum + slot[acrossTracks], 0)

  return covered === place[acrossTracks] ? beside : []
}

function removeUnusedTracks<TContent>(grid: Grid<TContent>, axis: GridAxis, removed = new Set<number>()) {
  const tracks = `${axis}s` as const

  for (let index = grid[tracks].length - 1; index > 0; index--) {
    if (grid.slots.some((slot) => slot[axis] === index)) continue

    if (removed.has(index - 1) && !removed.has(index)) {
      grid[tracks][index - 1] = grid[tracks][index]
      removed.delete(index - 1)
    }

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

export function getTrackTemplate(tracks: GridTrack[]) {
  return tracks.map((track) => (track.size === 'fill' ? 'minmax(0, 1fr)' : track.size === 'fixed' ? `${track.pixels ?? 0}px` : 'max-content')).join(' ')
}
