import { cloneData } from '@utils/utils'
import { createSection } from './defaults'
import { findBlockExpressions, removeCallSlot, removeParameterPieces } from './block-expression'
import type { TableBox, TableColumn, TableConfiguration, TableContent, TablePage, TableSection, TableSummary, TableSummaryPlace } from './types'

export function getTables(configuration: TableConfiguration) {
  return configuration.page.tables
}

export function getFirstTable(configuration: TableConfiguration) {
  return getTables(configuration)[0]
}

export function replaceTableContent(configuration: TableConfiguration, content: TableContent): TableConfiguration {
  return replacePage(configuration, {
    ...configuration.page,
    tables: configuration.page.tables.map((table) => (table.id === content.id ? content : table))
  })
}

export function getFirstTableSections(configuration: TableConfiguration) {
  return getFirstTable(configuration).sections
}

export function getFirstTableColumns(configuration: TableConfiguration) {
  return getFirstTableSections(configuration).flatMap((section) => section.columns)
}

export function getNextTableItemId(configuration: TableConfiguration) {
  const ids = getTables(configuration).flatMap((table) => [...table.summaries.map((summary) => summary.id), ...table.sections.flatMap((section) => [section.id, ...section.columns.map((column) => column.id)])])

  return Math.max(0, ...ids) + 1
}

export function findColumn(configuration: TableConfiguration, id: number) {
  return getTables(configuration)
    .flatMap((table) => table.sections.flatMap((section) => section.columns))
    .find((column) => column.id === id)
}

export function findSection(configuration: TableConfiguration, id: number) {
  return getTables(configuration)
    .flatMap((table) => table.sections)
    .find((section) => section.id === id)
}

export function findSectionOfColumn(configuration: TableConfiguration, columnId: number) {
  return getTables(configuration)
    .flatMap((table) => table.sections)
    .find((section) => section.columns.some((column) => column.id === columnId))
}

function withSections(configuration: TableConfiguration, sections: TableSection[]) {
  return replaceTableContent(configuration, {
    ...getFirstTable(configuration),
    sections
  })
}

export function insertSection(configuration: TableConfiguration, section: TableSection, index: number) {
  const sections = getFirstTableSections(configuration)

  return withSections(configuration, [...sections.slice(0, index), section, ...sections.slice(index)])
}

export function insertColumn(configuration: TableConfiguration, column: TableColumn, sectionId: number, position: number) {
  return withSections(
    configuration,
    getFirstTableSections(configuration).map((section) => (section.id === sectionId ? { ...section, columns: [...section.columns.slice(0, position), column, ...section.columns.slice(position)] } : section))
  )
}

export function splitSection(configuration: TableConfiguration, columnId: number) {
  const section = findSectionOfColumn(configuration, columnId)
  if (!section) return configuration

  const position = section.columns.findIndex((column) => column.id === columnId)
  const parts = [section.columns.slice(0, position), section.columns.slice(position, position + 1), section.columns.slice(position + 1)].filter((columns) => columns.length > 0)

  let nextId = getNextTableItemId(configuration)

  const created = parts.map((columns, index): TableSection => ({
    ...cloneData({ ...section, columns: [] }),
    id: index === 0 ? section.id : nextId++,
    columns
  }))

  return withSections(
    configuration,
    getFirstTableSections(configuration).flatMap((entry) => (entry === section ? created : [entry]))
  )
}

export function replaceColumn(configuration: TableConfiguration, column: TableColumn) {
  return withSections(
    configuration,
    getFirstTableSections(configuration).map((section) => (section.columns.some((entry) => entry.id === column.id) ? { ...section, columns: section.columns.map((entry) => (entry.id === column.id ? column : entry)) } : section))
  )
}

export function replaceSection(configuration: TableConfiguration, section: TableSection) {
  return withSections(
    configuration,
    getFirstTableSections(configuration).map((entry) => (entry.id === section.id ? { ...section, columns: entry.columns } : entry))
  )
}

export function removeColumn(configuration: TableConfiguration, id: number) {
  const next = withSections(
    configuration,
    getFirstTableSections(configuration).map((section) => (section.columns.some((column) => column.id === id) ? { ...section, columns: section.columns.filter((column) => column.id !== id) } : section))
  )
  const content = getFirstTable(next)

  return replaceTableContent(next, {
    ...content,
    summaries: content.summaries.map((summary) => ({
      ...summary,
      nameColumnId: summary.nameColumnId === id ? null : summary.nameColumnId,
      cells: summary.cells.filter((cell) => cell.columnId !== id)
    }))
  })
}

export function removeSection(configuration: TableConfiguration, id: number) {
  const section = findSection(configuration, id)
  const sections = getFirstTableSections(configuration).filter((entry) => entry.id !== id)
  const next = withSections(configuration, sections.length > 0 ? sections : [createSection(getNextTableItemId(configuration))])

  return (section?.columns ?? []).reduce((result, column) => removeColumn(result, column.id), next)
}

export function moveColumn(configuration: TableConfiguration, id: number, sectionId: number, position: number) {
  const column = findColumn(configuration, id)
  const source = findSectionOfColumn(configuration, id)
  const target = findSection(configuration, sectionId)
  if (!column || !source || !target) return configuration

  const index = source.columns.indexOf(column)
  const at = source === target && position > index ? position - 1 : position

  return withSections(
    configuration,
    getFirstTableSections(configuration).map((section) => {
      if (section !== source && section !== target) return section

      const columns = section.columns.filter((entry) => entry.id !== id)

      if (section === target) {
        columns.splice(at, 0, column)
      }

      return {
        ...section,
        columns
      }
    })
  )
}

export function moveSection(configuration: TableConfiguration, id: number, index: number) {
  const section = findSection(configuration, id)
  if (!section) return configuration

  const current = getFirstTableSections(configuration).indexOf(section)
  const sections = getFirstTableSections(configuration).filter((entry) => entry !== section)

  sections.splice(index > current ? index - 1 : index, 0, section)

  return withSections(configuration, sections)
}

export function findSummary(configuration: TableConfiguration, id: number) {
  return getTables(configuration)
    .flatMap((table) => table.summaries)
    .find((summary) => summary.id === id)
}

function findTableOfSummary(configuration: TableConfiguration, id: number) {
  return getTables(configuration).find((table) => table.summaries.some((summary) => summary.id === id))
}

export function insertSummary(configuration: TableConfiguration, tableId: number, summary: TableSummary, index: number) {
  const table = getTables(configuration).find((entry) => entry.id === tableId)
  if (!table) return configuration

  return replaceTableContent(configuration, {
    ...table,
    summaries: [...table.summaries.slice(0, index), summary, ...table.summaries.slice(index)]
  })
}

export function replaceSummary(configuration: TableConfiguration, summary: TableSummary) {
  const table = findTableOfSummary(configuration, summary.id)
  if (!table) return configuration

  return replaceTableContent(configuration, {
    ...table,
    summaries: table.summaries.map((entry) => (entry.id === summary.id ? summary : entry))
  })
}

export function moveSummary(configuration: TableConfiguration, id: number, place: TableSummaryPlace, position: number) {
  const table = findTableOfSummary(configuration, id)
  const summary = table?.summaries.find((entry) => entry.id === id)
  if (!table || !summary) return configuration

  const others = table.summaries.filter((entry) => entry !== summary)
  const group = others.filter((entry) => entry.place === place)

  others.splice(position < group.length ? others.indexOf(group[position]) : others.length, 0, {
    ...summary,
    place
  })

  return replaceTableContent(configuration, {
    ...table,
    summaries: others
  })
}

export function removeSummary(configuration: TableConfiguration, id: number) {
  const table = findTableOfSummary(configuration, id)
  if (!table) return configuration

  return replaceTableContent(configuration, {
    ...table,
    summaries: table.summaries.filter((summary) => summary.id !== id)
  })
}

export function getNextPageItemId(configuration: TableConfiguration) {
  const page = configuration.page

  return Math.max(0, ...page.boxes.map((box) => box.id), ...page.tables.map((table) => table.id)) + 1
}

export function findBox(configuration: TableConfiguration, id: number) {
  return configuration.page.boxes.find((box) => box.id === id)
}

export function replaceBox(configuration: TableConfiguration, box: TableBox) {
  return replacePage(configuration, {
    ...configuration.page,
    boxes: configuration.page.boxes.map((entry) => (entry.id === box.id ? box : entry))
  })
}

export function replacePage(configuration: TableConfiguration, page: TablePage): TableConfiguration {
  return {
    ...configuration,
    page
  }
}

export function removeParameter(configuration: TableConfiguration, variableId: number, index: number) {
  const next = cloneData(configuration)

  for (const expression of findBlockExpressions([next.page, next.variables])) {
    removeCallSlot(expression, variableId, index)
  }

  next.variables = next.variables.map((variable) => {
    if (variable.id !== variableId) return variable

    removeParameterPieces(variable.expression, index)

    return {
      ...variable,
      parameters: variable.parameters.filter((_, position) => position !== index)
    }
  })

  return next
}
