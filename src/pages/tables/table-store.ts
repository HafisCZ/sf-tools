import { shallowRef } from 'vue'
import { randomHash } from '@utils/hash'
import { IndexedDBWrapper } from '~/data/database'
import { getExampleEntries, loadExample } from '~/pages/tables/sources'
import { readTableData, sortTables, STARTING_TABLES, TABLE_TYPES, writeTableData, type TableData } from '~/pages/tables/utils'
import type { TableConfiguration, TableType } from '~/xun/configuration/types'
import { PageRenderer } from '~/xun/renderer/page'

export type SavedTable = {
  id: string
  /**
   * Listed before the other tables
   */
  pinned: boolean
  /**
   * The table its page opens first
   */
  default: boolean
  /**
   * Guilds and players that open this table first
   */
  defaultFor: string[]
  updatedAt: number
  /**
   * Picture of the table with example rows
   */
  preview: Blob | null
  configuration: TableConfiguration
}

type StoredTable = {
  id: string
  pinned: boolean
  default: boolean
  defaultFor?: string[]
  updatedAt: number
  preview?: Blob | null
  configuration: TableData
}

const STORE = 'tables'

const tables = shallowRef<SavedTable[]>([])

let database: IndexedDBWrapper | undefined
let loading: Promise<void> | undefined

function toStored(table: SavedTable): StoredTable {
  return {
    ...table,
    configuration: writeTableData(table.configuration)
  }
}

async function open() {
  try {
    database = await new IndexedDBWrapper('sftools-statistics', 1, { [STORE]: { key: 'id' } }, [], []).open()
  } catch {
    // Without a database the tables only live until the page is closed
    database = undefined
  }

  const stored = (await database?.where<StoredTable>(STORE)) ?? []

  tables.value = stored.map((table) => ({
    ...table,
    defaultFor: table.defaultFor ?? [],
    preview: table.preview ?? null,
    configuration: readTableData(table.configuration)
  }))

  if (tables.value.length === 0) {
    await write(TABLE_TYPES.flatMap((type) => Object.values(STARTING_TABLES[type]).map((configuration, index) => createTable(configuration, index === 0))))
  }

  void drawMissingPreviews()
}

async function drawPreview(id: string) {
  const table = getTable(id)
  if (!table) return

  let preview: Blob | null = null

  try {
    await loadExample()

    preview = await PageRenderer.drawImage(
      table.configuration,
      getExampleEntries(table.configuration.type),
      {
        order: null,
        limit: 12
      },
      1
    )
  } catch {
    preview = null
  }

  const current = getTable(id)

  if (current && current.updatedAt === table.updatedAt && current.preview !== preview) {
    await write([{ ...current, preview }])
  }
}

async function drawMissingPreviews() {
  for (const table of tables.value.filter((entry) => entry.preview === null)) {
    await drawPreview(table.id)
  }
}

async function write(changed: SavedTable[]) {
  await database?.transaction([STORE], function (transaction) {
    for (const table of changed) {
      transaction.set(STORE, toStored(table))
    }
  })

  tables.value = [...tables.value.filter((table) => changed.every((entry) => entry.id !== table.id)), ...changed]
}

function load() {
  loading ??= open()

  return loading
}

function getTable(id: string) {
  return tables.value.find((table) => table.id === id)
}

function getTables(type: TableType) {
  return sortTables(tables.value.filter((table) => table.configuration.type === type))
}

function createTable(configuration: TableConfiguration, isDefault: boolean): SavedTable {
  return {
    id: randomHash(),
    pinned: false,
    default: isDefault,
    defaultFor: [],
    updatedAt: Date.now(),
    preview: null,
    configuration
  }
}

async function create(configuration: TableConfiguration) {
  const table = createTable(configuration, getTables(configuration.type).length === 0)

  await write([table])
  await drawPreview(table.id)

  return table.id
}

async function save(id: string, configuration: TableConfiguration) {
  const table = getTable(id)

  if (table) {
    await write([{ ...table, configuration, updatedAt: Date.now() }])
    await drawPreview(id)
  }
}

async function remove(id: string) {
  await database?.remove(STORE, id)

  tables.value = tables.value.filter((table) => table.id !== id)
}

async function setPinned(id: string, pinned: boolean) {
  const table = getTable(id)

  if (table) {
    await write([{ ...table, pinned }])
  }
}

async function setDefault(id: string) {
  const table = getTable(id)
  if (!table) return

  const previous = getTables(table.configuration.type).filter((entry) => entry.default && entry.id !== id)

  await write([...previous.map((entry) => ({ ...entry, default: false })), { ...table, default: true }])
}

async function setDefaultFor(id: string, identifier: string, enabled: boolean) {
  const table = getTable(id)
  if (!table) return

  const changed = tables.value
    .filter((entry) => entry.id !== id && entry.defaultFor.includes(identifier))
    .map((entry) => ({
      ...entry,
      defaultFor: entry.defaultFor.filter((value) => value !== identifier)
    }))

  const others = table.defaultFor.filter((value) => value !== identifier)

  await write([...changed, { ...table, defaultFor: enabled ? [...others, identifier] : others }])
}

async function moveDefaultFor(sources: string[], target: string) {
  let taken = tables.value.some((table) => table.defaultFor.includes(target))

  const changed = tables.value
    .filter((table) => table.defaultFor.some((identifier) => sources.includes(identifier)))
    .map((table) => {
      const defaultFor = table.defaultFor.filter((identifier) => !sources.includes(identifier))

      if (!taken) {
        defaultFor.push(target)

        taken = true
      }

      return {
        ...table,
        defaultFor
      }
    })

  if (changed.length > 0) {
    await write(changed)
  }
}

export function useTableStore() {
  return {
    tables,
    load,
    getTable,
    getTables,
    create,
    save,
    remove,
    setPinned,
    setDefault,
    setDefaultFor,
    moveDefaultFor
  }
}
