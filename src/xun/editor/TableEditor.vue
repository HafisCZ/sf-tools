<template>
  <div ref="root-ref" :class="expressionTarget ? 'pr-[60vw]' : 'pr-[30vw]'">
    <div v-if="blank" class="mx-auto flex h-126 w-px items-center justify-center bg-blue-500">
      <InsertButton :label="localize('add_column')" large @click.stop="addColumn(sections[0].id, 0)" />
    </div>
    <div class="relative bg-page bg-[radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] bg-size-[18px_18px]" :class="{ hidden: blank }">
      <div ref="page-ref" class="relative py-6" />
      <div class="pointer-events-none absolute inset-0 z-21">
        <template v-for="point in blank ? [] : insertPoints" :key="`${point.label}-${point.sectionId}-${point.index}`">
          <div v-if="point.line" class="absolute w-px bg-blue-500" :style="{ left: `${point.x}px`, top: `${point.line.top}px`, height: `${point.line.height}px` }" />
          <InsertButton class="pointer-events-auto absolute -translate-1/2" :style="{ left: `${point.x}px`, top: `${point.y}px` }" :label="localize(point.label)" @click.stop="insert(point)" />
        </template>
        <InsertButton
          v-for="point in blank ? [] : summaryInsertPoints"
          :key="`summary-${point.side}`"
          class="pointer-events-auto absolute -translate-1/2"
          :style="{ left: `${point.x}px`, top: `${point.y}px` }"
          :label="localize(point.side === 'top' ? 'insert_summary_above' : 'insert_summary_below')"
          @click.stop="addSummary(point.insert)"
        />
      </div>
    </div>
    <div data-edit-panel class="fixed right-0 bottom-0 z-20 flex" :style="{ top: `${panelTop}px` }">
      <BlockExpressionEditor v-if="expressionTarget" :target="expressionTarget" :editor="editor" @close="editor.workspace.close()" />
      <EditorSidebar :title="title">
        <template #title>
          <SelectionPath :steps="pathSteps" @select="controller?.select($event)" />
        </template>
        <template v-if="slots.actions" #actions>
          <slot name="actions" />
        </template>
        <template v-if="selection?.type === 'column'" #tabs>
          <SFTabs v-model="columnTab" class="border-b border-line px-3 py-2" :options="columnTabs" />
        </template>
        <template v-if="selection?.type === 'column' && selectedColumn">
          <ColumnSettings v-if="columnTab === 'column'" :key="`column-${selectedColumn.id}`" v-model="selectedColumn" :settings="settings" :editor="editor" :pick-value="selectedColumn.id === addedColumnId" />
          <HeadingSettings v-else-if="columnTab === 'heading'" :key="`heading-${selectedColumn.id}`" v-model="selectedColumn" :settings="settings" :editor="editor" />
          <CellSettings v-else :key="`cells-${selectedColumn.id}`" v-model="selectedColumn" :settings="settings" :editor="editor" />
        </template>
        <SectionSettings v-else-if="selection?.type === 'section' && selectedSection" :key="selectedSection.id" v-model="selectedSection" :settings="settings" :editor="editor" />
        <BoxSettings v-else-if="selectedBox" :key="`box-${selectedBox.id}`" v-model="selectedBox" :base="settings.table" :editor="editor" />
        <SummaryCellSettings v-else-if="selectedSummary && selectedSummaryColumn" :key="`summary-${selectedSummary.id}-${selectedSummaryColumn.id}`" v-model="selectedSummary" :column="selectedSummaryColumn" :settings="settings" :editor="editor" />
        <SummarySettings v-else-if="selectedSummary" :key="`summary-${selectedSummary.id}`" v-model="selectedSummary" :columns="columns" :settings="settings" :editor="editor" />
        <TableSettings v-else v-model="settings" v-model:page="page" v-model:name="name" v-model:description="description" v-model:variables="variables" :values="editor.variableValues.value" :sections="sections" :editor="editor" />
      </EditorSidebar>
    </div>
    <Teleport to="body">
      <SFDropdownMenu v-if="menu" :anchor="menu.anchor" :items="menuItems" float="right" position="bottom" @close="menu = null" />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFTabs from '@library/SFTabs.vue'
import { type DropdownItem, type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useAnimationFramePosition } from '@utils/position'
import { useModelField } from '@utils/vue'
import { type TableArray } from '~/script/table'
import { createColumn, createSection, createSummary } from '~/xun/configuration/defaults'
import { bringToFront, insertPageColumn, insertPageRow, removeBox, removePageColumn, removePageRow, sendToBack } from '~/xun/configuration/page-grid'
import {
  findSection,
  findSectionOfColumn,
  findSummary,
  getFirstTable,
  getFirstTableColumns,
  getFirstTableSections,
  getNextTableItemId,
  insertColumn,
  insertSection,
  insertSummary,
  removeColumn,
  removeSection,
  removeSummary,
  replaceBox,
  replaceColumn,
  replacePage,
  replaceSection,
  replaceSummary,
  replaceTableContent,
  splitSection
} from '~/xun/configuration/structure'
import type { TableBox, TableColumn, TableConfiguration, TablePage, TableSection, TableSettings as TableSettingsData, TableSummary } from '~/xun/configuration/types'
import BoxSettings from '~/xun/editor/settings/BoxSettings.vue'
import CellSettings from '~/xun/editor/settings/CellSettings.vue'
import ColumnSettings from '~/xun/editor/settings/ColumnSettings.vue'
import { TableController } from '~/xun/editor/controller'
import { createTableEditorState } from '~/xun/editor/editor-state'
import EditorSidebar from '~/xun/editor/settings/EditorSidebar.vue'
import BlockExpressionEditor from '~/xun/editor/expression/BlockExpressionEditor.vue'
import HeadingSettings from '~/xun/editor/settings/HeadingSettings.vue'
import SectionSettings from '~/xun/editor/settings/SectionSettings.vue'
import SelectionPath from '~/xun/editor/settings/SelectionPath.vue'
import SummaryCellSettings from '~/xun/editor/settings/SummaryCellSettings.vue'
import SummarySettings from '~/xun/editor/settings/SummarySettings.vue'
import TableSettings from '~/xun/editor/settings/TableSettings.vue'
import InsertButton from '~/xun/editor/InsertButton.vue'
import type { SelectionStep, TableInsertPoint, TableMenu, TableSelection, TableSummaryInsert, TableSummaryInsertPoint } from '~/xun/editor/types'

type ColumnTab = 'column' | 'heading' | 'cells'

defineOptions({
  name: 'TableEditor'
})

const props = defineProps<{
  /**
   * Rows of the table
   */
  data?: TableArray
}>()

const slots = defineSlots<{
  /**
   * Buttons at the end of the sidebar header
   */
  actions?(): unknown
}>()

const model = defineModel<TableConfiguration>({ required: true })

const localize = useLocalize('tables')

const rootElement = useTemplateRef('root-ref')
const pageElement = useTemplateRef('page-ref')

const rootPosition = useAnimationFramePosition(ref(true), () => rootElement.value?.getBoundingClientRect())

const panelTop = computed(() => Math.max(50, rootPosition.value?.top ?? 50))

const current = shallowRef(model.value)

const configuration = computed({
  get: () => current.value,
  set: (value: TableConfiguration) => {
    current.value = value
    model.value = value
    controller.value?.setConfiguration(value)
  }
})

const controller = shallowRef<TableController>()
const selection = shallowRef<TableSelection | null>(null)
const menu = shallowRef<TableMenu | null>(null)
const insertPoints = shallowRef<TableInsertPoint[]>([])
const summaryInsertPoints = shallowRef<TableSummaryInsertPoint[]>([])
const addedColumnId = ref<number | null>(null)

const name = useModelField(configuration, 'name')
const description = useModelField(configuration, 'description')
const variables = useModelField(configuration, 'variables')

const sections = computed(() => getFirstTableSections(configuration.value))

const columns = computed(() => getFirstTableColumns(configuration.value))

const blank = computed(() => sections.value.length === 1 && sections.value[0].columns.length === 0)

const editor = createTableEditorState(configuration, selection, controller)

const expressionTarget = computed(() => editor.workspace.target.value)

const selectedColumn = computed({
  get: () => editor.selectedColumn.value,
  set: (column: TableColumn | undefined) => {
    if (column) {
      configuration.value = replaceColumn(configuration.value, column)
    }
  }
})

const selectedSection = computed({
  get: () => editor.selectedSection.value,
  set: (section: TableSection | undefined) => {
    if (section) {
      configuration.value = replaceSection(configuration.value, section)
    }
  }
})

const selectedBox = computed({
  get: () => editor.selectedBox.value,
  set: (box: TableBox | undefined) => {
    if (box) {
      configuration.value = replaceBox(configuration.value, box)
    }
  }
})

const selectedSummary = computed({
  get: () => editor.selectedSummary.value,
  set: (summary: TableSummary | undefined) => {
    if (summary) {
      configuration.value = replaceSummary(configuration.value, summary)
    }
  }
})

const selectedSummaryColumn = computed(() => editor.selectedSummaryColumn.value)

const settings = computed({
  get: () => getFirstTable(configuration.value).settings,
  set: (value: TableSettingsData) => {
    configuration.value = replaceTableContent(configuration.value, {
      ...getFirstTable(configuration.value),
      settings: value
    })
  }
})

const page = computed({
  get: () => configuration.value.page,
  set: (value: TablePage) => {
    configuration.value = replacePage(configuration.value, value)
  }
})

const title = computed(() => {
  const item = selection.value

  if (!item) {
    return localize('table')
  } else if (item.type === 'section') {
    return selectedSection.value?.name || localize('section')
  } else if (item.type === 'column') {
    return selectedColumn.value?.name.value || localize('column')
  } else if (item.type === 'summary-cell') {
    return selectedSummaryColumn.value?.name.value || localize('column')
  }

  return editor.selectionName.value
})

const pathSteps = computed((): SelectionStep[] => {
  const item = selection.value
  const steps: SelectionStep[] = [
    {
      label: localize('table'),
      selection: null
    }
  ]

  if (!item || item.type === 'cells') return steps

  if (item.type === 'box') {
    steps.push({
      label: title.value,
      selection: item
    })

    return steps
  } else if (item.type === 'summary' || item.type === 'summary-cell') {
    const summary = findSummary(configuration.value, item.id)

    steps.push({
      label: summary?.name.value || localize('summary_row'),
      selection: {
        type: 'summary',
        id: item.id
      }
    })

    if (item.type === 'summary-cell') {
      steps.push({
        label: title.value,
        selection: item
      })
    }

    return steps
  }

  const section = item.type === 'section' ? findSection(configuration.value, item.id) : findSectionOfColumn(configuration.value, item.id)

  if (section) {
    steps.push({ label: section.name || localize('section'), selection: { type: 'section', id: section.id } })
  }

  if (item.type === 'column') {
    steps.push({ label: title.value, selection: item })
  }

  return steps
})

const columnTab = ref<ColumnTab>('column')

const columnTabs = computed((): SelectOption<ColumnTab>[] => [
  { value: 'column', label: localize('column') },
  { value: 'heading', label: localize('heading') },
  { value: 'cells', label: localize('cells') }
])

watch(
  () => (selection.value?.type === 'column' ? selection.value.id : null),
  () => {
    columnTab.value = 'column'
  }
)

const menuItems = computed((): DropdownItem[] => {
  const item = menu.value?.item
  if (!item) return []

  if (item.type === 'box') {
    return [
      {
        label: localize('bring_to_front'),
        action: () => (page.value = bringToFront(page.value, item.id))
      },
      {
        label: localize('send_to_back'),
        action: () => (page.value = sendToBack(page.value, item.id))
      },
      {
        type: 'divider'
      },
      {
        label: localize.global('general.delete'),
        image: 'trash',
        action: () => (page.value = removeBox(page.value, item.id))
      }
    ]
  } else if (item.type === 'cells') {
    const rows = controller.value?.pageRenderer.gridRows ?? []
    const last = rows[item.row + item.rows - 1]
    const pageRows = rows.slice(item.row, item.row + item.rows).flatMap((row) => (row.spare || row.table ? [] : [row.row]))

    return [
      {
        label: localize('add_box'),
        image: 'plus',
        action: () => controller.value?.addBox(item)
      },
      {
        type: 'divider'
      },
      {
        label: localize('insert_row_above'),
        action: () => (page.value = insertPageRow(page.value, rows[item.row].row))
      },
      {
        label: localize('insert_row_below'),
        action: () => (page.value = insertPageRow(page.value, last.spare ? last.row : last.row + 1))
      },
      {
        label: localize('insert_column_left'),
        action: () => (page.value = insertPageColumn(page.value, item.column))
      },
      {
        label: localize('insert_column_right'),
        action: () => (page.value = insertPageColumn(page.value, item.column + item.columns))
      },
      {
        type: 'divider'
      },
      {
        label: localize('delete_row'),
        image: 'trash',
        disabled: pageRows.length === 0,
        action: () => removePageRows(pageRows)
      },
      {
        label: localize('delete_column'),
        image: 'trash',
        disabled: item.columns >= page.value.columns.length,
        action: () => removePageColumns(item.column, item.columns)
      }
    ]
  } else if (item.type === 'page-row') {
    return [
      {
        label: localize('insert_row_above'),
        action: () => (page.value = insertPageRow(page.value, item.index))
      },
      {
        label: localize('insert_row_below'),
        action: () => (page.value = insertPageRow(page.value, item.index + 1))
      },
      {
        type: 'divider'
      },
      {
        label: localize('delete_row'),
        image: 'trash',
        disabled: page.value.tables.some((table) => table.row === item.index),
        action: () => (page.value = removePageRow(page.value, item.index))
      }
    ]
  } else if (item.type === 'page-column') {
    return [
      {
        label: localize('insert_column_left'),
        action: () => (page.value = insertPageColumn(page.value, item.index))
      },
      {
        label: localize('insert_column_right'),
        action: () => (page.value = insertPageColumn(page.value, item.index + 1))
      },
      {
        type: 'divider'
      },
      {
        label: localize('delete_column'),
        image: 'trash',
        disabled: page.value.columns.length <= 1,
        action: () => (page.value = removePageColumn(page.value, item.index))
      }
    ]
  } else if (item.type === 'summary' || item.type === 'summary-cell') {
    const summary = findSummary(configuration.value, item.id)
    const table = getFirstTable(configuration.value)
    if (!summary) return []

    const index = table.summaries.indexOf(summary)

    return [
      {
        label: localize('insert_summary_above'),
        action: () =>
          addSummary({
            table: table.id,
            index,
            place: summary.place
          })
      },
      {
        label: localize('insert_summary_below'),
        action: () =>
          addSummary({
            table: table.id,
            index: index + 1,
            place: summary.place
          })
      },
      {
        type: 'divider'
      },
      {
        label: localize('delete_summary_row'),
        action: () => (configuration.value = removeSummary(configuration.value, item.id))
      }
    ]
  } else if (item.type === 'column') {
    const section = findSectionOfColumn(configuration.value, item.id)
    if (!section) return []

    const index = section.columns.findIndex((column) => column.id === item.id)

    return [
      { label: localize('insert_column_left'), action: () => addColumn(section.id, index) },
      { label: localize('insert_column_right'), action: () => addColumn(section.id, index + 1) },
      { label: localize('split'), disabled: section.columns.length === 1, action: () => split(item.id) },
      {
        label: localize('add_summary_row'),
        action: addSummaryRow
      },
      { type: 'divider' },
      { label: localize('delete_column'), action: () => (configuration.value = removeColumn(configuration.value, item.id)) }
    ]
  } else if (item.type !== 'section') {
    return []
  }

  const section = findSection(configuration.value, item.id)
  if (!section) return []

  const index = sections.value.indexOf(section)

  return [
    { label: localize('insert_section_left'), action: () => addSection(index) },
    { label: localize('insert_section_right'), action: () => addSection(index + 1) },
    { label: localize('add_column'), action: () => addColumn(section.id, section.columns.length) },
    {
      label: localize('add_summary_row'),
      action: addSummaryRow
    },
    { type: 'divider' },
    { label: localize('delete_section'), action: () => (configuration.value = removeSection(configuration.value, item.id)) }
  ]
})

watch(blank, () => controller.value?.select(selection.value), { flush: 'post' })

let frame = 0

watch([model, () => props.data], ([value, data], [, previousData]) => {
  const outside = value !== current.value
  if (!outside && data === previousData) return

  if (outside) {
    current.value = value
    menu.value = null
    editor.reset()
    controller.value?.select(null)
  }

  controller.value?.update(value, data)
})

onMounted(() => {
  window.addEventListener('keydown', handleEscape)
  window.addEventListener('keydown', removeWithKey)
  window.addEventListener('click', deselect)

  const instance = new TableController(pageElement.value as HTMLElement, configuration.value, props.data)

  instance.subscribe('select', (value) => {
    selection.value = value
  })

  instance.subscribe('menu', (value) => {
    menu.value = value
  })

  instance.subscribe('change', (value) => {
    configuration.value = value
  })

  instance.tableRenderer.subscribe('render', () => {
    editor.rows.value = instance.tableRenderer.rows
    editor.variableValues.value = instance.tableRenderer.getVariableValues()
  })

  instance.render()

  controller.value = instance

  updateInsertPoints()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscape)
  window.removeEventListener('keydown', removeWithKey)
  window.removeEventListener('click', deselect)

  cancelAnimationFrame(frame)

  controller.value?.destroy()
})

function handleEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.target instanceof HTMLInputElement || document.querySelector('[data-content-container]') || editor.workspace.drag.value) return

  if (editor.workspace.selected.value) {
    editor.workspace.select(null)
  } else if (editor.workspace.target.value) {
    editor.workspace.close()
  } else {
    controller.value?.select(null)
  }
}

function removeWithKey(event: KeyboardEvent) {
  const item = selection.value
  const target = event.target as HTMLElement
  if ((event.key !== 'Delete' && event.key !== 'Backspace') || item?.type !== 'box' || target.closest('input, textarea, [contenteditable]')) return

  event.preventDefault()

  page.value = removeBox(page.value, item.id)
}

function deselect(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element) || !target.isConnected || target.closest('[data-edit-panel], [data-content-container]')) return

  if (target === pageElement.value || target === controller.value?.pageRenderer.root || !pageElement.value?.contains(target)) {
    controller.value?.select(null)
  }
}

function updateInsertPoints() {
  const points = controller.value?.getInsertPoints() ?? []
  const summaryPoints = controller.value?.getSummaryInsertPoints() ?? []

  if (JSON.stringify(points) !== JSON.stringify(insertPoints.value)) {
    insertPoints.value = points
  }

  if (JSON.stringify(summaryPoints) !== JSON.stringify(summaryInsertPoints.value)) {
    summaryInsertPoints.value = summaryPoints
  }

  frame = requestAnimationFrame(updateInsertPoints)
}

function insert(point: TableInsertPoint) {
  if (point.sectionId === null) {
    addSection(point.index)
  } else {
    void addColumn(point.sectionId, point.index)
  }
}

function selectAdded(item: TableSelection) {
  controller.value?.select(item)
  controller.value?.reveal(item)
}

async function addColumn(sectionId: number, index: number) {
  const column = createColumn(getNextTableItemId(configuration.value))

  configuration.value = insertColumn(configuration.value, column, sectionId, index)
  addedColumnId.value = column.id

  selectAdded({ type: 'column', id: column.id })

  await nextTick()

  addedColumnId.value = null
}

function addSection(index: number) {
  const section = createSection(getNextTableItemId(configuration.value))

  configuration.value = insertSection(configuration.value, section, index)

  selectAdded({ type: 'section', id: section.id })
}

function removePageRows(rows: number[]) {
  let next = page.value

  for (const row of [...rows].reverse()) {
    next = removePageRow(next, row)
  }

  page.value = next
}

function removePageColumns(first: number, count: number) {
  let next = page.value

  for (let column = first + count - 1; column >= first; column--) {
    next = removePageColumn(next, column)
  }

  page.value = next
}

function addSummaryRow() {
  const table = getFirstTable(configuration.value)

  addSummary({
    table: table.id,
    index: table.summaries.length,
    place: 'below'
  })
}

function addSummary(insert: TableSummaryInsert) {
  const summary = createSummary(getNextTableItemId(configuration.value))

  configuration.value = insertSummary(
    configuration.value,
    insert.table,
    {
      ...summary,
      place: insert.place
    },
    insert.index
  )

  controller.value?.select({
    type: 'summary',
    id: summary.id
  })
}

function split(columnId: number) {
  configuration.value = splitSection(configuration.value, columnId)

  const section = findSectionOfColumn(configuration.value, columnId)

  if (section) {
    controller.value?.select({ type: 'section', id: section.id })
  }
}
</script>
