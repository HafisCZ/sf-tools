import { cloneData } from '@utils/utils'
import { createSection } from './defaults'
import { findBlockExpressions, removeCallSlot, removeParameterPieces } from './block-expression'
import type { TableColumn, TableConfiguration, TableContent, TableSection } from './types'

export function getTableContent(configuration: TableConfiguration) {
  return configuration.layout.slots.find((slot) => slot.content.type === 'table')?.content as TableContent
}

export function replaceTableContent(configuration: TableConfiguration, content: TableContent): TableConfiguration {
  return {
    ...configuration,
    layout: {
      ...configuration.layout,
      slots: configuration.layout.slots.map((slot) => (slot.content.type === 'table' ? { ...slot, content } : slot))
    }
  }
}

export function getSections(configuration: TableConfiguration) {
  return getTableContent(configuration).sections
}

export function getColumns(configuration: TableConfiguration) {
  return getSections(configuration).flatMap((section) => section.columns)
}

export function getNextId(configuration: TableConfiguration) {
  return Math.max(0, ...getSections(configuration).flatMap((section) => [section.id, ...section.columns.map((column) => column.id)])) + 1
}

export function findColumn(configuration: TableConfiguration, id: number) {
  return getColumns(configuration).find((column) => column.id === id)
}

export function findSection(configuration: TableConfiguration, id: number) {
  return getSections(configuration).find((section) => section.id === id)
}

export function findSectionOf(configuration: TableConfiguration, columnId: number) {
  return getSections(configuration).find((section) => section.columns.some((column) => column.id === columnId))
}

function withSections(configuration: TableConfiguration, sections: TableSection[]) {
  return replaceTableContent(configuration, {
    ...getTableContent(configuration),
    sections
  })
}

export function insertSection(configuration: TableConfiguration, section: TableSection, index: number) {
  const sections = getSections(configuration)

  return withSections(configuration, [...sections.slice(0, index), section, ...sections.slice(index)])
}

export function insertColumn(configuration: TableConfiguration, column: TableColumn, sectionId: number, position: number) {
  return withSections(
    configuration,
    getSections(configuration).map((section) => (section.id === sectionId ? { ...section, columns: [...section.columns.slice(0, position), column, ...section.columns.slice(position)] } : section))
  )
}

export function splitSection(configuration: TableConfiguration, columnId: number) {
  const section = findSectionOf(configuration, columnId)
  if (!section) return configuration

  const position = section.columns.findIndex((column) => column.id === columnId)
  const parts = [section.columns.slice(0, position), section.columns.slice(position, position + 1), section.columns.slice(position + 1)].filter((columns) => columns.length > 0)

  let nextId = getNextId(configuration)

  const created = parts.map((columns, index): TableSection => ({
    ...cloneData({ ...section, columns: [] }),
    id: index === 0 ? section.id : nextId++,
    columns
  }))

  return withSections(
    configuration,
    getSections(configuration).flatMap((entry) => (entry === section ? created : [entry]))
  )
}

export function replaceColumn(configuration: TableConfiguration, column: TableColumn) {
  return withSections(
    configuration,
    getSections(configuration).map((section) => (section.columns.some((entry) => entry.id === column.id) ? { ...section, columns: section.columns.map((entry) => (entry.id === column.id ? column : entry)) } : section))
  )
}

export function replaceSection(configuration: TableConfiguration, section: TableSection) {
  return withSections(
    configuration,
    getSections(configuration).map((entry) => (entry.id === section.id ? { ...section, columns: entry.columns } : entry))
  )
}

export function removeColumn(configuration: TableConfiguration, id: number) {
  return withSections(
    configuration,
    getSections(configuration).map((section) => (section.columns.some((column) => column.id === id) ? { ...section, columns: section.columns.filter((column) => column.id !== id) } : section))
  )
}

export function removeSection(configuration: TableConfiguration, id: number) {
  const sections = getSections(configuration).filter((section) => section.id !== id)

  return withSections(configuration, sections.length > 0 ? sections : [createSection(getNextId(configuration))])
}

export function moveColumn(configuration: TableConfiguration, id: number, sectionId: number, position: number) {
  const column = findColumn(configuration, id)
  const source = findSectionOf(configuration, id)
  const target = findSection(configuration, sectionId)
  if (!column || !source || !target) return configuration

  const index = source.columns.indexOf(column)
  const at = source === target && position > index ? position - 1 : position

  return withSections(
    configuration,
    getSections(configuration).map((section) => {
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

  const current = getSections(configuration).indexOf(section)
  const sections = getSections(configuration).filter((entry) => entry !== section)

  sections.splice(index > current ? index - 1 : index, 0, section)

  return withSections(configuration, sections)
}

export function removeParameter(configuration: TableConfiguration, variableId: number, index: number) {
  const next = cloneData(configuration)

  for (const expression of findBlockExpressions([next.layout, next.variables])) {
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
