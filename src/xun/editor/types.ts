import type { IconName } from '@utils/icons'
import type { Rectangle } from '@utils/position'
import type { TableItem } from '~/xun/configuration/types'

export type TableRowKind = 'cells' | 'headers' | 'sections'

export type TableSelection = TableItem

export type SelectionStep = {
  /**
   * Name shown for the step
   */
  label: string
  /**
   * What the step selects, null is the whole table
   */
  selection: TableSelection | null
}

export type TableMenu = {
  item: TableItem
  anchor: Rectangle
}

export type TableInsertPoint = {
  label: 'add_column' | 'insert_column_left' | 'insert_column_right' | 'insert_section_left' | 'insert_section_right'
  /**
   * Center of the button from the top left corner of the table
   */
  x: number
  y: number
  /**
   * Line the button sits on, only in a section without columns
   */
  line: TableInsertLine | null
  /**
   * Section the column goes into, null adds a section
   */
  sectionId: number | null
  /**
   * Place among the columns of the section, or among the sections
   */
  position: number
}

export type TableInsertLine = {
  top: number
  height: number
}

export type ValuePickerOption = {
  value: string
  label: string
  icon: IconName
  description: string
  active: boolean
}

export type TableTab = 'general' | 'rows' | 'variables' | 'look' | 'sections' | 'headings' | 'cells'
