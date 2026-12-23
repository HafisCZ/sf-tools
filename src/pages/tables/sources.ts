import { type SelectOption } from '@utils/components'
import { formatDate } from '@utils/formatting'
import { sortDescending } from '@utils/utils'
import { Site } from '~/core/site'
import { GroupModel } from '~/core/models/group'
import { PlayerModel } from '~/core/models/player'
import { ModelUtils } from '~/core/models/utils'
import { DatabaseManager } from '~/data/database-manager'
import { PlayaResponse } from '~/data/playa-response'
import { BrowseTableArray, GroupTableArray, PlayerTableArray, type TableArray } from '~/script/table'
import type { TableType } from '~/xun/configuration/types'

export type TableSource = {
  identifier: string
  timestamp: number
  reference: number
}

type ListFilter = {
  others: boolean
  own: boolean
  latest: boolean
  matches: (current: GroupModel | PlayerModel, compare: GroupModel | PlayerModel) => boolean
}

type ExampleScan = {
  timestamp: number
  guilds: GroupModel[]
  players: PlayerModel[]
}

/**
 * Identifier of the invented example data
 */
export const EXAMPLE_IDENTIFIER = 'example'

export function getIdentifierOptions(type: TableType): SelectOption[] {
  if (type === 'players' || type === 'guilds') return []

  const histories = Object.entries<{ Latest: GroupModel | PlayerModel }>(type === 'guild' ? DatabaseManager.Groups : DatabaseManager.Players)

  return sortDescending(histories, ([, history]) => history.Latest.Timestamp).map(([identifier, history]) => ({
    value: identifier,
    label: history.Latest.Name,
    description: history.Latest.Prefix
  }))
}

export function getTimestampOptions(type: TableType, identifier: string): SelectOption<number>[] {
  if (identifier === EXAMPLE_IDENTIFIER) return []

  switch (type) {
    case 'guild':
      return getGuildScans(identifier).map((scan) => ({
        value: scan.Timestamp,
        label: formatDate(scan.Timestamp),
        description: scan.MembersPresent >= scan.MembersTotal ? undefined : `${scan.MembersPresent} / ${scan.MembersTotal}`
      }))
    case 'players':
      return toTimestampOptions(DatabaseManager.PlayerTimestamps)
    case 'guilds':
      return toTimestampOptions(DatabaseManager.GroupTimestamps.map(Number))
    default:
      return []
  }
}

function toTimestampOptions(timestamps: number[]) {
  return sortDescending([...timestamps], (timestamp) => timestamp).map((timestamp) => ({
    value: timestamp,
    label: formatDate(timestamp)
  }))
}

function getGuildScans(identifier: string) {
  return DatabaseManager.getGroup(identifier)?.List.filter((scan) => scan.MembersPresent) ?? []
}

const EVERY_ROW: ListFilter = {
  others: true,
  own: false,
  latest: false,
  matches: function () {
    return true
  }
}

export function createEntries(type: TableType, source: TableSource, filter = EVERY_ROW): TableArray {
  if (source.identifier === EXAMPLE_IDENTIFIER) return getExampleEntries(type)

  switch (type) {
    case 'guild':
      return createGuildEntries(source)
    case 'player':
      return createPlayerEntries(source)
    case 'players':
      return createBrowseEntries(source, filter, DatabaseManager.Players, (history) => history.List)
    case 'guilds':
      return createBrowseEntries(source, filter, DatabaseManager.Groups, (history) => (Site.options.groups_empty ? history.List : history.List.filter((scan) => scan.MembersPresent)))
  }
}

function createGuildEntries(source: TableSource) {
  const guild = DatabaseManager.getGroup(source.identifier, source.timestamp)
  const entries = new GroupTableArray({
    timestamp: source.timestamp,
    reference: source.reference,
    subject: guild && {
      current: guild,
      compare: findCompareScan(getGuildScans(source.identifier), guild, source.reference)
    }
  })

  for (const member of DatabaseManager.getGroup(source.identifier)?.[source.timestamp]?.Players ?? []) {
    const player = DatabaseManager.getPlayer(member.LinkId as string, source.timestamp)

    if (player) {
      entries.add(player, getComparePlayer(player, source.reference))
    }
  }

  return entries
}

export function getGuildSimulatorData(identifier: string, timestamp: number) {
  const members = DatabaseManager.getGroup(identifier, timestamp)?.Players ?? []

  return members.flatMap((member) => DatabaseManager.getPlayer(member.LinkId as string, timestamp) ?? []).map((player) => ModelUtils.toSimulatorData(player))
}

function getComparePlayer(player: PlayerModel, reference: number) {
  const exact = DatabaseManager.getPlayer(player.LinkId, reference)
  if (exact) return exact

  const entry = findCompareScan(DatabaseManager.getPlayer(player.LinkId)?.List ?? [], player, reference)

  return DatabaseManager.getPlayer(player.LinkId, entry.Timestamp)
}

function createPlayerEntries(source: TableSource) {
  const scans = DatabaseManager.getPlayer(source.identifier)?.List ?? []
  const entries = new PlayerTableArray({
    subject: scans.length > 0 ? getPlayerSubject(scans) : undefined
  })

  scans.forEach((scan, index) => entries.add(scan, scans[index + 1]))

  return entries
}

function createBrowseEntries<THistory extends { Own: boolean }, TScan extends GroupModel | PlayerModel>(source: TableSource, filter: ListFilter, histories: Record<string, THistory>, getScans: (history: THistory) => TScan[]) {
  const entries = new BrowseTableArray({
    timestamp: source.timestamp,
    reference: source.reference
  })

  for (const history of Object.values(histories)) {
    if (!history.Own && (filter.own || !filter.others)) continue

    const scans = getScans(history)
    const current = scans.find((scan) => scan.Timestamp <= source.timestamp)
    if (!current) continue

    const latest = current.Timestamp === source.timestamp
    const compare = findCompareScan(scans, current, source.reference)

    if ((latest || !filter.latest) && filter.matches(current, compare)) {
      entries.add(current, compare, latest, false)
    }
  }

  return entries
}

function getPlayerSubject(scans: PlayerModel[]) {
  return {
    current: scans[0],
    compare: scans[1] ?? scans[0]
  }
}

function findCompareScan<TScan extends GroupModel | PlayerModel>(scans: TScan[], current: TScan, reference: number) {
  return [...scans].reverse().find((scan) => scan.Timestamp >= reference && scan.Timestamp <= current.Timestamp) ?? current
}

const exampleScans: ExampleScan[] = []
const exampleEntries = new Map<TableType, TableArray>()

function createExampleScan(file: unknown, shift: number): ExampleScan {
  const raw = PlayaResponse.importData(file)

  for (const entity of [...raw.groups, ...raw.players]) {
    entity.timestamp += shift
    entity.offset += shift
  }

  const guilds = raw.groups.map((data) => {
    const guild = new GroupModel(data)

    guild.LinkId = guild.Identifier

    for (const member of guild.Players) {
      member.LinkId = member.Identifier
    }

    return guild
  })

  const players = raw.players.map((data) => {
    const player = new PlayerModel(data)
    const guild = guilds.find((entry) => entry.Identifier === data.group)

    player.LinkId = player.Identifier
    player.injectGroup(guild)
    player.Group.LinkId = data.group

    if (guild) {
      guild.MembersPresent++
    }

    return player
  })

  return {
    timestamp: raw.players[0].timestamp,
    guilds,
    players
  }
}

let exampleLoading: Promise<void> | undefined

export function loadExample() {
  exampleLoading ??= readExample()

  return exampleLoading
}

async function readExample() {
  const files = (await import('./example.json')).default
  const newest = Math.max(...files.map((file) => Date.parse(file.log.entries[0].startedDateTime)))
  const shift = Date.now() - newest

  exampleScans.push(...files.map((file) => createExampleScan(file, shift)).sort((a, b) => b.timestamp - a.timestamp))
}

function createExampleEntries(type: TableType): TableArray {
  const current = exampleScans[0]
  const previous = exampleScans[1]
  const times = {
    timestamp: current.timestamp,
    reference: previous.timestamp
  }

  const findPlayer = (scan: ExampleScan, player: PlayerModel) => scan.players.find((entry) => entry.Identifier === player.Identifier)

  switch (type) {
    case 'guild': {
      const guild = current.guilds[0]
      const rows = new GroupTableArray({
        ...times,
        subject: {
          current: guild,
          compare: previous.guilds.find((entry) => entry.Identifier === guild.Identifier) ?? guild
        }
      })

      for (const player of current.players.filter((entry) => entry.Data.group === guild.Identifier)) {
        rows.add(player, findPlayer(previous, player))
      }

      return rows
    }
    case 'player': {
      const history = exampleScans.flatMap((scan) => findPlayer(scan, current.players[0]) ?? [])
      const rows = new PlayerTableArray({
        subject: getPlayerSubject(history)
      })

      history.forEach((player, index) => rows.add(player, history[index + 1]))

      return rows
    }
    case 'players': {
      const rows = new BrowseTableArray(times)

      for (const player of current.players) {
        rows.add(player, findPlayer(previous, player), true, false)
      }

      return rows
    }
    case 'guilds': {
      const rows = new BrowseTableArray(times)

      for (const guild of current.guilds) {
        rows.add(
          guild,
          previous.guilds.find((entry) => entry.Identifier === guild.Identifier),
          true,
          false
        )
      }

      return rows
    }
  }
}

export function getExampleEntries(type: TableType) {
  let rows = exampleEntries.get(type)

  if (!rows) {
    rows = createExampleEntries(type)

    exampleEntries.set(type, rows)
  }

  return rows
}
