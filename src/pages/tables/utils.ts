import { type IconName } from '@utils/icons'
import { cloneData, isEqual, isPlainObject } from '@utils/utils'
import type { SavedTable } from '~/pages/tables/table-store'
import { createBox, createColumn, createConfiguration, createSection, createSummary, createSummaryCell } from '~/xun/configuration/defaults'
import { getFirstTable } from '~/xun/configuration/structure'
import type { TableConfiguration, TableType } from '~/xun/configuration/types'
import GUILD_OVERVIEW from './starting-tables/guild-overview.json'
import GUILDS_OVERVIEW from './starting-tables/guilds-overview.json'
import PLAYER_OVERVIEW from './starting-tables/player-overview.json'
import PLAYERS_OVERVIEW from './starting-tables/players-overview.json'

export type TableAction = 'edit' | 'duplicate' | 'pin' | 'default' | 'default-here' | 'export' | 'delete'

/**
 * Configuration without the values that match the defaults, the format of Export and of the database
 */
export type TableData = Record<string, unknown>

export const TABLE_TYPES: TableType[] = ['guild', 'player', 'players', 'guilds']

export const TYPE_ICONS: Record<TableType, IconName> = {
  guild: 'user-group',
  player: 'user',
  players: 'database',
  guilds: 'table'
}

function getType(value: unknown) {
  return isPlainObject(value) && typeof value.type === 'string' ? value.type : undefined
}

function getBaseItem(base: unknown[], item: unknown, index: number) {
  const type = getType(item)
  const typed = type === undefined ? undefined : base.find((entry) => getType(entry) === type)

  return typed ?? base[index] ?? base[0]
}

function stripDefaults(value: unknown, base: unknown): unknown {
  if (isPlainObject(value) && isPlainObject(base)) {
    const result: Record<string, unknown> = {}

    for (const key of Object.keys(value)) {
      const entry = value[key]

      // A field without a value is left out, like the fields that match the defaults
      if (entry !== undefined && !isEqual(entry, base[key])) {
        result[key] = stripDefaults(entry, base[key])
      }
    }

    return result
  } else if (Array.isArray(value)) {
    return value.map(function (item: unknown, index) {
      if (!Array.isArray(base) || base.length === 0) return cloneData(item)

      const stripped = stripDefaults(item, getBaseItem(base, item, index))
      const type = getType(item)

      return type === undefined || !isPlainObject(stripped)
        ? stripped
        : {
            ...stripped,
            type
          }
    })
  }

  return cloneData(value)
}

function fillDefaults(value: unknown, base: unknown): unknown {
  if (isPlainObject(value) && isPlainObject(base)) {
    const result = cloneData(base)

    for (const key of Object.keys(value)) {
      result[key] = fillDefaults(value[key], base[key])
    }

    return result
  } else if (Array.isArray(value) && Array.isArray(base) && base.length > 0) {
    return value.map(function (item, index) {
      return fillDefaults(item, getBaseItem(base, item, index))
    })
  }

  return value
}

// Every item of a list is compared with the item of the same type in here, or else with the first one
function createDefaults() {
  const defaults = createConfiguration('guild')
  const table = getFirstTable(defaults)

  table.sections = [
    {
      ...createSection(0),
      columns: [createColumn(0)]
    }
  ]

  table.summaries = [
    {
      ...createSummary(0),
      cells: [createSummaryCell(0)]
    }
  ]

  defaults.page.boxes = [createBox(0)]

  return defaults
}

export function writeTableData(configuration: TableConfiguration): TableData {
  return {
    ...(stripDefaults(configuration, createDefaults()) as TableData),
    type: configuration.type,
    name: configuration.name,
    description: configuration.description
  }
}

export function readTableData(data: TableData) {
  return fillDefaults(data, createDefaults()) as TableConfiguration
}

export function writeTableText(configuration: TableConfiguration) {
  return JSON.stringify(writeTableData(configuration))
}

export function readTableText(text: string) {
  return readTableData(JSON.parse(text) as TableData)
}

/**
 * The tables a new user starts with, by page and key, the first of a page is its default
 */
export const STARTING_TABLES: Record<TableType, Record<string, TableConfiguration>> = {
  guild: {
    overview: readTableData(GUILD_OVERVIEW)
  },
  player: {
    overview: readTableData(PLAYER_OVERVIEW)
  },
  players: {
    overview: readTableData(PLAYERS_OVERVIEW)
  },
  guilds: {
    overview: readTableData(GUILDS_OVERVIEW)
  }
}

export function sortTables(tables: SavedTable[]) {
  return [...tables].sort((a, b) => Number(b.default) - Number(a.default) || Number(b.pinned) - Number(a.pinned) || a.configuration.name.localeCompare(b.configuration.name))
}

export function searchTables(tables: SavedTable[], search: string) {
  const text = search.trim().toLowerCase()

  return tables.filter((table) => `${table.configuration.name}\n${table.configuration.description}`.toLowerCase().includes(text))
}
