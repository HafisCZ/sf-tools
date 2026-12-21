import { formatDate, formatPrefix } from '@utils/formatting'
import { useDialog } from '@utils/dialogs'
import { useLoader } from '@utils/loader'
import { useLocalize } from '@utils/localization'
import { toArray, unique } from '@utils/utils'
import { type PlayerModel } from '~/core/models/player'
import { Site } from '~/core/site'
import { DatabaseManager } from '~/data/database-manager'
import { type RawEntity, type RawGroup, type RawPlayer } from '~/data/types'
import ExportFileDialog from '~/pages/stats/dialogs/ExportFileDialog.vue'
import TagDialog from '~/pages/stats/dialogs/TagDialog.vue'
import TableConfirmDialog from '~/pages/tables/dialogs/TableConfirmDialog.vue'
import { quote, type QueryLanguage, type QueryTarget } from '~/script/query'

export type Scan = {
  timestamp: number
  date: string
  time: string
  players: RawPlayer[]
  groups: RawGroup[]
  servers: string[]
  tags: string[]
}

export type ScanEntryType = 'players' | 'guilds'

export type ScanSelection = 'none' | 'some' | 'all'

export type ScanEntry = {
  key: string
  data: RawEntity
  scan: Scan
  link: string
  linked: boolean
  name: string
  server: string
  tags: string[]
  player?: PlayerModel
  members?: number
}

export function getEntityKey(entity: RawEntity) {
  return `${entity.identifier}:${entity.timestamp}`
}

export function getScanEntities(scan: Scan): RawEntity[] {
  return [...scan.groups, ...scan.players]
}

export function getScanSearch(entity: RawEntity) {
  return `id(${quote(DatabaseManager.getLink(entity.identifier) as string)})`
}

export function countItems(name: 'scan' | 'entry' | 'player' | 'guild', value: number) {
  const localize = useLocalize('tables.scans')

  return value === 1
    ? localize(`${name}_one`)
    : localize(`${name}_many`, {
        count: value
      })
}

function parseDay(text: string) {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text.trim())

  return match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])).getTime() : null
}

const DAY = 86400000

function matchesDate(timestamp: number, range: string) {
  const parts = range.includes('..') ? range.split('..') : [range, range]
  const from = parts[0] ? parseDay(parts[0]) : -Infinity
  const to = parts[1] ? parseDay(parts[1]) : Infinity

  return from !== null && to !== null && timestamp >= from && timestamp < to + DAY
}

export function createScan(timestamp: number): Scan {
  const players: RawPlayer[] = []
  const groups: RawGroup[] = []

  for (const identifier of DatabaseManager.Timestamps.values(timestamp)) {
    if (DatabaseManager.isPlayer(identifier)) {
      const player = DatabaseManager.Players[identifier]?.[timestamp]?.Data

      if (player) {
        players.push(player)
      }
    } else {
      const group = DatabaseManager.Groups[identifier]?.[timestamp]?.Data

      if (group) {
        groups.push(group)
      }
    }
  }

  const entities: RawEntity[] = [...groups, ...players]

  return {
    timestamp: Number(timestamp),
    date: formatDate(timestamp, true, false),
    time: formatDate(timestamp, false, true),
    players,
    groups,
    servers: unique(entities.map((entity) => formatPrefix(entity.prefix))),
    tags: unique(entities.flatMap((entity) => toArray(entity.tag)))
  }
}

export function createScans() {
  return Array.from(DatabaseManager.Timestamps.keys())
    .sort((first, second) => second - first)
    .map(createScan)
    .filter((scan) => scan.players.length + scan.groups.length > 0)
}

function createEntry(scan: Scan, entity: RawEntity): ScanEntry {
  const link = DatabaseManager.getLink(entity.identifier) as string

  return {
    key: getEntityKey(entity),
    data: entity,
    scan,
    link,
    linked: DatabaseManager.getLinkedIdentifiers(link).length > 1,
    name: entity.name,
    server: formatPrefix(entity.prefix),
    tags: toArray(entity.tag)
  }
}

export function createScanEntries(scans: Scan[], type: ScanEntryType): ScanEntry[] {
  if (type === 'players') {
    return scans.flatMap((scan) =>
      scan.players.map((player) => {
        const entry = createEntry(scan, player)

        return {
          ...entry,
          player: DatabaseManager.Players[entry.link]?.[player.timestamp]
        }
      })
    )
  }

  return scans.flatMap((scan) =>
    scan.groups.map((group) => {
      const entry = createEntry(scan, group)

      return {
        ...entry,
        members: DatabaseManager.Groups[entry.link]?.[group.timestamp]?.MembersTotal
      }
    })
  )
}

export function tagEntries(timestamps: number[], instances: RawEntity[], callback: () => void) {
  useDialog(
    TagDialog,
    instances.length > 0
      ? {
          instances
        }
      : {
          timestamps
        },
    {
      callback: (changed) => {
        if (changed) callback()
      }
    }
  )
}

export function exportEntries(entities: RawEntity[], related: boolean) {
  const players = entities.filter((entity): entity is RawPlayer => DatabaseManager.isPlayer(entity.identifier))
  const groups = entities.filter((entity): entity is RawGroup => !DatabaseManager.isPlayer(entity.identifier))

  useDialog(ExportFileDialog, {
    files: () => ({
      players,
      groups: related ? DatabaseManager.relatedGroupData(players, groups, Site.options.export_bundle_groups) : groups
    }),
    filesPrefix: 'files',
    fileOnly: true
  })
}

export async function runWithLoader(action: () => Promise<unknown>) {
  const loader = useLoader()

  loader.start()

  try {
    await action()
  } finally {
    loader.stop()
  }
}

export async function deleteEntries(timestamps: number[], instances: RawEntity[]) {
  const localize = useLocalize('tables.scans')
  const items = timestamps.length > 0 ? countItems('scan', timestamps.length) : countItems('entry', instances.length)

  const confirmed = await new Promise<boolean>((resolve) => {
    useDialog(
      TableConfirmDialog,
      {
        title: localize('delete_title', {
          items
        }),
        message: localize('delete_message'),
        confirm: localize('delete'),
        cancel: localize.global('dialog.shared.cancel')
      },
      {
        callback: (value) => resolve(value === true)
      }
    )
  })
  if (!confirmed) return false

  await runWithLoader(() =>
    DatabaseManager.removeEntries({
      timestamps,
      instances
    })
  )

  return true
}

export function createScanQueryLanguage(): QueryLanguage {
  return {
    fields: ['player', 'guild', 'server', 'date', 'id'],
    aliases: {
      p: 'player',
      g: 'guild',
      s: 'server'
    },
    options: [],
    headers: [],
    functions: [],
    classes: [],
    values: (kind) => {
      switch (kind) {
        case 'player':
          return unique(Object.values(DatabaseManager.PlayerNames))
        case 'guild':
          return unique(Object.values(DatabaseManager.GroupNames))
        case 'server':
          return DatabaseManager.Prefixes.map(formatPrefix)
        case 'tag':
          return Object.keys(DatabaseManager.getTagsForTimestamp()).filter((tag) => tag !== 'undefined')
        case 'id':
          return unique([...Object.keys(DatabaseManager.Players), ...Object.keys(DatabaseManager.Groups)].flatMap((identifier) => [identifier, ...DatabaseManager.getLinkedIdentifiers(identifier)]))
        default:
          return []
      }
    }
  }
}

export function createScanQueryTarget(scan: Scan): QueryTarget {
  const players = scan.players.map((player) => player.name)
  const guilds = scan.groups.map((group) => group.name)
  const identifiers = unique(getScanEntities(scan).flatMap((entity) => [entity.identifier, DatabaseManager.getLink(entity.identifier) as string]))

  return {
    values: () => [...players, ...guilds, ...scan.servers],
    field: (field) => {
      switch (field) {
        case 'player':
          return players
        case 'guild':
          return guilds
        case 'server':
          return scan.servers
        case 'id':
          return identifiers
        default:
          return [...players, ...guilds]
      }
    },
    classId: () => 0,
    date: (range) => matchesDate(scan.timestamp, range),
    tags: () => scan.tags,
    evaluate: () => false
  }
}

export function createEntryQueryTarget(entry: ScanEntry): QueryTarget {
  const guild = entry.player ? entry.player.Group.Name : entry.name
  const players = entry.player ? [entry.name] : []
  const guilds = guild ? [guild] : []
  const identifiers = unique([entry.data.identifier, entry.link])

  return {
    values: () => [...players, ...guilds, entry.server],
    field: (field) => {
      switch (field) {
        case 'player':
          return players
        case 'guild':
          return guilds
        case 'server':
          return [entry.server]
        case 'id':
          return identifiers
        default:
          return [...players, ...guilds]
      }
    },
    classId: () => 0,
    date: (range) => matchesDate(entry.scan.timestamp, range),
    tags: () => entry.tags,
    evaluate: () => false
  }
}
