import { computed, reactive, ref, shallowRef, watch, type Ref, type ShallowRef } from 'vue'
import { formatDate } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { type TableEntry } from '~/script/table'
import { createBlockExpression } from '~/xun/configuration/block-expression'
import { findBox, findColumn, findSection, findSummary, getFirstTableColumns, removeParameter as removeParameterFrom } from '~/xun/configuration/structure'
import type { BlockExpressionScope, TableConfiguration, TableFormat, TableNode, TablePartItem, TableSlotItem, TableVariable } from '~/xun/configuration/types'
import type { TableController } from './controller'
import { createBlockExpressionWorkspace, getVariableScope, NO_SCOPE } from './expression/workspace'
import type { TableSelection, TableTab } from './types'

export type TableEditorState = ReturnType<typeof createTableEditorState>

export function createTableEditorState(configuration: Ref<TableConfiguration>, selection: Ref<TableSelection | null>, controller: ShallowRef<TableController | undefined>) {
  const localize = useLocalize('tables')

  const rows = shallowRef<TableEntry[]>([])
  const variableValues = shallowRef<Record<string, unknown>>({})
  const previewRow = ref(0)
  const tableTab = ref<TableTab>('general')
  const openGroups = reactive(new Set(['appearance', 'page', 'box-appearance', 'summary-appearance']))

  const type = computed(() => configuration.value.type)
  const variables = computed(() => configuration.value.variables)

  const selectedColumn = computed(() => {
    const item = selection.value

    return item?.type === 'column' ? findColumn(configuration.value, item.id) : undefined
  })

  const selectedSection = computed(() => {
    const item = selection.value

    return item?.type === 'section' ? findSection(configuration.value, item.id) : undefined
  })

  const selectedBox = computed(() => {
    const item = selection.value

    return item?.type === 'box' ? findBox(configuration.value, item.id) : undefined
  })

  const selectedSummary = computed(() => {
    const item = selection.value

    return item?.type === 'summary' || item?.type === 'summary-cell' ? findSummary(configuration.value, item.id) : undefined
  })

  const selectedSummaryColumn = computed(() => {
    const item = selection.value

    return item?.type === 'summary-cell' ? findColumn(configuration.value, item.column) : undefined
  })

  const selectionName = computed(() => {
    if (selectedBox.value) {
      return localize('box')
    } else if (selectedSummary.value) {
      return selectedSummary.value.name.value || localize('summary_row')
    }

    return selectedColumn.value?.name.value ?? selectedSection.value?.name ?? localize('table')
  })

  const rowNames = computed(() => rows.value.map((entry) => (type.value === 'player' ? formatDate(entry.current.Timestamp) : entry.current.Name)))

  const host = {
    type,
    variables,
    previewRow,
    evaluate,
    addVariable,
    openVariable
  }

  const workspace = createBlockExpressionWorkspace(host)
  const variableWorkspace = createBlockExpressionWorkspace(host)

  const openedVariableId = ref<number | null>(null)
  const openedFromBlockId = ref<string | null>(null)

  const openedVariable = computed(() => variables.value.find((variable) => variable.id === openedVariableId.value))

  watch(
    openedVariable,
    (value) => {
      if (!value && openedVariableId.value !== null) {
        closeVariable()
      }
    },
    { flush: 'post' }
  )

  function evaluate(node: TableNode, scope: BlockExpressionScope, row: number) {
    const columnId = selectedColumn.value?.id ?? (selectedSection.value?.columns ?? getFirstTableColumns(configuration.value)).at(0)?.id

    return controller.value?.tableRenderer.evaluateNode(node, scope, rows.value.at(row), columnId)
  }

  function previewFormat(columnId: number, slot: TableSlotItem, format: TableFormat | null, isChange: boolean) {
    return controller.value?.tableRenderer.previewFormat(columnId, slot, format, isChange, rows.value) ?? ''
  }

  function previewPart(part: TablePartItem) {
    return controller.value?.tableRenderer.previewPart(part, rows.value.at(0))
  }

  function addVariable(variable: TableVariable) {
    configuration.value = {
      ...configuration.value,
      variables: [...configuration.value.variables, variable]
    }
  }

  function updateVariable(id: number, change: Partial<TableVariable>) {
    configuration.value = {
      ...configuration.value,
      variables: configuration.value.variables.map((variable) => (variable.id === id ? { ...variable, ...change } : variable))
    }
  }

  function removeParameter(variableId: number, index: number) {
    configuration.value = removeParameterFrom(configuration.value, variableId, index)
  }

  function openVariable(id: number, blockId: string) {
    openedFromBlockId.value = blockId

    if (openedVariableId.value === id) return

    openedVariableId.value = id

    variableWorkspace.open({
      key: Symbol('Variable'),
      get title() {
        return openedVariable.value?.name ?? ''
      },
      label: localize('result'),
      accepts: ['any'],
      get scope() {
        return openedVariable.value ? getVariableScope(openedVariable.value) : NO_SCOPE
      },
      read: () => openedVariable.value?.expression ?? createBlockExpression(),
      write: (expression) => updateVariable(id, { expression })
    })
  }

  function closeVariable() {
    variableWorkspace.close()
    openedVariableId.value = null
    openedFromBlockId.value = null
  }

  function setPreviewRow(value: number) {
    previewRow.value = value
  }

  function setTableTab(value: TableTab) {
    tableTab.value = value
  }

  function isGroupOpen(id: string) {
    return openGroups.has(id)
  }

  function toggleGroup(id: string) {
    if (!openGroups.delete(id)) {
      openGroups.add(id)
    }
  }

  function reset() {
    workspace.close()
    closeVariable()
    previewRow.value = 0
  }

  return {
    type,
    variables,
    rows,
    variableValues,
    rowNames,
    previewRow,
    tableTab,
    selectedColumn,
    selectedSection,
    selectedBox,
    selectedSummary,
    selectedSummaryColumn,
    selectionName,
    workspace,
    variableWorkspace,
    openedVariable,
    openedFromBlockId,
    evaluate,
    previewFormat,
    previewPart,
    addVariable,
    updateVariable,
    removeParameter,
    openVariable,
    closeVariable,
    setPreviewRow,
    setTableTab,
    isGroupOpen,
    toggleGroup,
    reset
  }
}
