import { formatDate, formatSpacedNumber } from '@utils/formatting'
import { countWhere, getTimestampOffset, sequence, sum } from '@utils/utils'
import { type GroupBattle, type GroupModel } from '~/core/models/group'
import { DatabaseManager } from '~/data/database-manager'
import { PlayaResponse } from '~/data/playa-response'

export type Period = {
  start: number
  end: number
}

type HellevatorFloor = {
  floor: number
  tokens: number
}

type HellevatorEvent = Period & {
  scans: GroupModel[]
  floors: Map<number, Map<string, HellevatorFloor>>
  raids: Map<number, Map<string, number>>
}

type ActivityBattle = {
  id: string
  day: number
  timestamp: number
  type: GroupBattle['Type']
  enemy: string
  members: Map<string, boolean>
}

export type GuildActivity = {
  scans: GroupModel[]
  events: HellevatorEvent[]
  battles: ActivityBattle[]
}

export type TableDay = {
  day: number
  label: string
  columns: number
}

export type TableCell = {
  text: string
  difference?: string
  empty?: boolean
  color?: string
  background?: string
}

export type TableRow<TCell> = {
  id: string
  name: string
  total: TableCell
  cells: TCell[]
}

export type HellevatorColumn = {
  id: string
  field: 'floor' | 'raid' | 'tokens'
  width: number
  hasDifference: boolean
  last: boolean
}

export type HellevatorTableData = {
  days: TableDay[]
  columns: HellevatorColumn[]
  rows: TableRow<TableCell>[]
  averageAttacks: string
  averages: TableCell[]
  turnout: number | undefined
  rank: number | undefined
  tokens: number | undefined
}

export type BattlesTableData = {
  days: TableDay[]
  columns: {
    id: string
    battle: ActivityBattle | undefined
    joined: number
    width: number
    last: boolean
  }[]
  rows: TableRow<boolean | undefined>[]
  turnout: number | undefined
}

function getDay(timestamp: number, offset: number) {
  return Math.floor((timestamp - offset) / (24 * 60 * 60 * 1000))
}

function getDays(period: Period) {
  return sequence(period.end - period.start + 1, period.start)
}

export function getToday() {
  return getDay(Date.now(), getTimestampOffset())
}

export function getDayDate(day: number) {
  return new Date(1970, 0, 1 + day)
}

export function isInPeriod(day: number, period: Period) {
  return day >= period.start && day <= period.end
}

function formatDay(day: number) {
  return formatDate(getDayDate(day), true, false).slice(0, 6)
}

export function formatPeriod(period: Period) {
  const end = getDayDate(period.end)

  return `${period.start === period.end ? '' : `${formatDay(period.start)} - `}${end.getFullYear() === new Date().getFullYear() ? formatDay(period.end) : formatDate(end, true, false)}`
}

export function readGuild(group: GroupModel): GuildActivity {
  const scans = DatabaseManager.Groups[group.LinkId].List.filter((entry) => entry.Own)
  const battles = new Map<string, ActivityBattle>()

  for (const scan of scans) {
    for (const battle of scan.Battles ?? []) {
      const id = `${battle.Timestamp - scan.Data.offset}-${battle.Enemy}`
      if (battles.has(id)) continue

      battles.set(id, {
        id,
        day: getDay(battle.Timestamp, scan.Data.offset),
        timestamp: battle.Timestamp,
        type: battle.Type,
        enemy: battle.Enemy,
        members: new Map(battle.Members.map((member) => [DatabaseManager.getLink(`${scan.Data.prefix}_p${member.ID}`) as string, member.Participated]))
      })
    }
  }

  return {
    scans,
    events: readEvents(scans),
    battles: Array.from(battles.values()).sort((a, b) => a.timestamp - b.timestamp)
  }
}

function readEvents(scans: GroupModel[]) {
  const events: HellevatorEvent[] = []

  let previousDay: number | undefined
  let previousFloors = new Map<string, HellevatorFloor>()

  for (const scan of [...scans].reverse()) {
    const day = getDay(scan.Timestamp, scan.Data.offset)
    const start = scan.Hellevator.Start && getDay(scan.Hellevator.Start, scan.Data.offset)
    const end = scan.Hellevator.End && getDay(scan.Hellevator.End - 1, scan.Data.offset)
    const floors = new Map<string, HellevatorFloor>()

    for (const member of scan.Players) {
      const id = member.LinkId as string
      const save = DatabaseManager.hasPlayer(id, scan.Timestamp) ? DatabaseManager.Players[id][scan.Timestamp].Data.gtsave : undefined

      if (save) {
        floors.set(id, { floor: save.floor ?? 0, tokens: save.tokens ?? 0 })
      }
    }

    for (const member of scan.Hellevator.Members ?? []) {
      floors.set(DatabaseManager.getLink(member.Identifier) as string, { floor: member.Floor, tokens: member.Tokens })
    }

    let event = events.at(-1)
    let isNew = !event

    if (start && end) {
      if (scan.Timestamp < (scan.Hellevator.Start as number)) continue

      isNew ||= event!.start < start
    } else {
      if (floors.size === 0) continue

      const changes = Array.from(floors, ([id, floor]) => floor.tokens - (previousFloors.get(id)?.tokens ?? floor.tokens))
      if (previousDay !== undefined && previousDay !== day && changes.every((change) => change === 0)) continue

      isNew ||= day >= event!.start + 11 || changes.some((change) => change < 0)
    }

    if (!event || isNew) {
      event = { start: start ?? day, end: end ?? day, scans: [], floors: new Map(), raids: new Map() }
      events.push(event)
    }

    event.start = start ?? event.start
    event.end = end ?? Math.max(event.end, day)
    event.scans.push(scan)

    if (floors.size > 0) {
      const floorsDay = Math.min(day, event.end)

      event.floors.set(floorsDay, new Map([...(event.floors.get(floorsDay) ?? []), ...floors]))

      previousDay = day
      previousFloors = floors
    }

    const raids = [
      { day: day - 1, members: scan.Hellevator.Raids.Yesterday ?? [] },
      { day, members: scan.Hellevator.Raids.Today ?? [] }
    ]

    for (const raid of raids) {
      const members = raid.members.filter((member) => member.Identifier)

      if (members.length > 0) {
        event.raids.set(raid.day, new Map(members.map((member) => [DatabaseManager.getLink(member.Identifier) as string, member.Plain])))
      }
    }
  }

  return events
}

function getMembers(guild: GuildActivity, period: Period) {
  const scans = guild.scans.map((scan) => ({ scan, day: getDay(scan.Timestamp, scan.Data.offset) }))
  const entry = scans.find((value) => isInPeriod(value.day, period)) ?? scans.filter((value) => value.day > period.end).at(-1) ?? scans[0]

  return entry.scan.Players.map((member) => ({ id: member.LinkId as string, name: PlayaResponse.unescape(member.Name) as string }))
}

function getHeatColor(value: number) {
  return `hsl(${Math.round(6 + value * 128)} 44% ${Math.round(25 + value * 3)}% / 0.8)`
}

function getAverage(values: (number | undefined)[]) {
  const known = values.filter((value) => value !== undefined)

  return known.length > 0 ? Math.round(sum(known) / known.length) : undefined
}

function formatDifference(value: number | undefined) {
  return value ? `${value > 0 ? '+' : ''}${formatSpacedNumber(value)}` : ''
}

export function createHellevatorTable(guild: GuildActivity, period: Period): HellevatorTableData | undefined {
  const events = guild.events.filter((event) => event.start <= period.end && event.end >= period.start)
  const lastEvent = events.at(-1)
  if (!lastEvent) return undefined

  const days = getDays(period)

  const entries = getMembers(guild, period).map((member) => {
    const values = new Map<number, { floor?: number; floorDifference?: number; raid?: number; tokens?: number; tokensDifference?: number }>()

    for (const event of events) {
      let last: HellevatorFloor | undefined

      for (const day of getDays(event)) {
        const current = event.floors.get(day)?.get(member.id)

        values.set(day, {
          floor: current?.floor,
          floorDifference: current && last && current.floor - last.floor,
          raid: event.raids.get(day)?.get(member.id),
          tokens: current?.tokens,
          tokensDifference: current && last && current.tokens - last.tokens
        })

        last = current ?? last
      }
    }

    const raids = days.flatMap((day) => values.get(day)?.raid ?? [])

    return { ...member, values, listed: raids.length, joined: countWhere(raids, (raid) => raid > 0) }
  })

  const fields = [
    { field: 'floor' as const, width: 132 },
    { field: 'raid' as const, width: 76 },
    { field: 'tokens' as const, width: 132 }
  ]

  const columns = days.flatMap((day) =>
    fields.map((entry) => {
      const field = entry.field
      const values = entries.map((member) => member.values.get(day)?.[field])
      const differences = field === 'raid' ? [] : entries.map((member) => member.values.get(day)?.[`${field}Difference`])

      return {
        ...entry,
        id: `${day}-${field}`,
        day,
        values,
        differences,
        sorted: values.filter((value) => value !== undefined).sort((a, b) => a - b),
        hasDifference: differences.some((difference) => difference),
        last: field === 'tokens' && day !== period.end
      }
    })
  )

  const joined = sum(entries.map((entry) => entry.joined))
  const listed = sum(entries.map((entry) => entry.listed))
  const scans = lastEvent.scans.filter((scan) => isInPeriod(Math.min(getDay(scan.Timestamp, scan.Data.offset), lastEvent.end), period)).reverse()

  return {
    days: days.map((day) => ({
      day,
      label: formatDay(day),
      columns: fields.length + countWhere(columns, (column) => column.day === day && column.hasDifference)
    })),
    columns,
    rows: entries.map((entry, row) => ({
      id: entry.id,
      name: entry.name,
      total: entry.listed > 0 ? { text: `${entry.joined} / ${entry.listed}`, background: getHeatColor(entry.joined / entry.listed) } : { text: '-', empty: true },
      cells: columns.map((column) => {
        const value = column.values[row]
        if (value === undefined || (column.field === 'raid' && value <= 0)) return { text: '-', empty: true }

        if (column.field === 'raid') return { text: String(value), color: '#111111', background: 'rgb(255 165 0 / 0.88)' }

        return {
          text: formatSpacedNumber(value),
          difference: formatDifference(column.differences[row]),
          background: column.sorted.length > 1 ? getHeatColor((column.sorted.indexOf(value) + column.sorted.lastIndexOf(value)) / 2 / (column.sorted.length - 1)) : undefined
        }
      })
    })),
    averageAttacks: listed > 0 ? (joined / countWhere(entries, (entry) => entry.listed > 0)).toFixed(1) : '-',
    averages: columns.map((column) => {
      const average = getAverage(column.values)
      if (average === undefined) return { text: '-', empty: true }

      return column.field === 'raid' ? { text: String(countWhere(column.sorted, (value) => value > 0)) } : { text: formatSpacedNumber(average), difference: formatDifference(getAverage(column.differences)) }
    }),
    turnout: listed > 0 ? joined / listed : undefined,
    rank: scans.find((scan) => scan.Hellevator.Rank)?.Hellevator.Rank,
    tokens: scans.find((scan) => scan.Hellevator.Tokens)?.Hellevator.Tokens
  }
}

export function createBattlesTable(guild: GuildActivity, period: Period): BattlesTableData | undefined {
  const days = getDays(period).map((day) => ({ day, battles: guild.battles.filter((battle) => battle.day === day) }))
  if (days.every((entry) => entry.battles.length === 0)) return undefined

  const columns = days.flatMap((entry) => {
    const battles = entry.battles.length > 0 ? entry.battles : [undefined]

    return battles.map((battle, index) => ({
      id: battle?.id ?? String(entry.day),
      battle,
      width: battles.length > 1 ? 50 : 100,
      last: index === battles.length - 1 && entry.day !== period.end
    }))
  })

  const rows = getMembers(guild, period).map((member) => {
    const cells = columns.map((column) => column.battle?.members.get(member.id))
    const listed = countWhere(cells, (cell) => cell !== undefined)
    const joined = countWhere(cells, (cell) => cell === true)

    return {
      ...member,
      listed,
      joined,
      total: listed > 0 ? { text: `${joined} / ${listed}`, background: getHeatColor(Math.max(0, (joined / listed - 0.7) / 0.3)) } : { text: '-', empty: true },
      cells
    }
  })

  const listed = sum(rows.map((row) => row.listed))

  return {
    days: days.map((entry) => ({
      day: entry.day,
      label: formatDay(entry.day),
      columns: Math.max(1, entry.battles.length)
    })),
    columns: columns.map((column, index) => ({
      ...column,
      joined: countWhere(rows, (row) => row.cells[index] === true)
    })),
    rows,
    turnout: listed > 0 ? sum(rows.map((row) => row.joined)) / listed : undefined
  }
}
