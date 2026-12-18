import { type IconName } from '@utils/icons'
import { cloneData, isEqual, isPlainObject } from '@utils/utils'
import type { SavedTable } from '~/pages/tables/table-store'
import { createColumn, createConfiguration, createSection } from '~/xun/configuration/defaults'
import { getTableContent } from '~/xun/configuration/structure'
import type { TableConfiguration, TableType } from '~/xun/configuration/types'
import STARTING_TABLE_DATA from './presets.json'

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

function strip(value: unknown, base: unknown): unknown {
  if (isPlainObject(value) && isPlainObject(base)) {
    const result: Record<string, unknown> = {}

    for (const key of Object.keys(value)) {
      const entry = value[key]

      // A field without a value is left out, like the fields that match the defaults
      if (entry !== undefined && !isEqual(entry, base[key])) {
        result[key] = strip(entry, base[key])
      }
    }

    return result
  } else if (Array.isArray(value)) {
    return value.map(function (item: unknown, index) {
      return Array.isArray(base) && base.length > 0 ? strip(item, base[index] ?? base[0]) : cloneData(item)
    })
  }

  return cloneData(value)
}

function fill(value: unknown, base: unknown): unknown {
  if (isPlainObject(value) && isPlainObject(base)) {
    const result = cloneData(base)

    for (const key of Object.keys(value)) {
      result[key] = fill(value[key], base[key])
    }

    return result
  } else if (Array.isArray(value) && Array.isArray(base) && base.length > 0) {
    return value.map(function (item, index) {
      return fill(item, base[index] ?? base[0])
    })
  }

  return value
}

// Every section and column is compared with the one section and column in here
function createDefaults() {
  const defaults = createConfiguration('guild')

  getTableContent(defaults).sections = [
    {
      ...createSection(0),
      columns: [createColumn(0)]
    }
  ]

  return defaults
}

export function writeTableData(configuration: TableConfiguration): TableData {
  return {
    ...(strip(configuration, createDefaults()) as TableData),
    type: configuration.type,
    name: configuration.name,
    description: configuration.description
  }
}

export function readTableData(data: TableData) {
  return fill(data, createDefaults()) as TableConfiguration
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
  guild: readStartingTables(STARTING_TABLE_DATA.guild),
  player: readStartingTables(STARTING_TABLE_DATA.player),
  players: readStartingTables(STARTING_TABLE_DATA.players),
  guilds: readStartingTables(STARTING_TABLE_DATA.guilds)
}

function readStartingTables(tables: Record<string, TableData>) {
  return Object.fromEntries(Object.entries(tables).map(([key, data]) => [key, readTableData(data)]))
}

export function sortTables(tables: SavedTable[]) {
  return [...tables].sort((a, b) => Number(b.default) - Number(a.default) || Number(b.pinned) - Number(a.pinned) || a.configuration.name.localeCompare(b.configuration.name))
}

export function searchTables(tables: SavedTable[], search: string) {
  const text = search.trim().toLowerCase()

  return tables.filter((table) => `${table.configuration.name}\n${table.configuration.description}`.toLowerCase().includes(text))
}
