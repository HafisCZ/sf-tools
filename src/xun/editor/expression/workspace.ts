import { computed, ref, shallowRef, type ComputedRef, type Ref } from 'vue'
import { type Rectangle } from '@utils/position'
import { cloneData } from '@utils/utils'
import { fitsType, getBlockReads, getLocalOption, getNodeType, isBlock } from '~/xun/configuration/blocks'
import type { BlockId, BlockMenuName, BlockOptionName } from '~/xun/configuration/definitions/types'
import { addGroup, changeBlockType, copyBlock, createBlock, createBlockExpression, findAddress, findBlock, findFittingSlot, fitNode, getBlocks, getNode, getSlotPart, moveGroup, nameLoops, removeBlock, removeGroup, replaceBlock, setNode, type SlotAddress } from '~/xun/configuration/block-expression'
import type { BlockExpression, BlockExpressionScope, BlockMenuOption, BlockValueType, TableBlock, TableNode, TableType, TableVariable } from '~/xun/configuration/types'

/**
 * A field whose expression the editor works on
 */
export type BlockExpressionTarget = {
  /**
   * Tells the fields apart, so a field knows it is the open one and closes only itself
   */
  key: symbol
  /**
   * Shown at the top of the editor
   */
  title: string
  /**
   * Name of the expression, shown above its pieces
   */
  label: string
  /**
   * Types the whole expression may give
   */
  accepts: BlockValueType[]
  /**
   * What the pieces of the expression can use
   */
  scope: BlockExpressionScope
  /**
   * Gives the expression as it is now
   */
  read: () => BlockExpression
  /**
   * Stores a changed expression back in the field
   */
  write: (expression: BlockExpression) => void
  /**
   * The variable the expression is the value of, its name and kind show above the pieces
   */
  variableId?: number
}

type BlockDrag = {
  block: TableBlock
  isNew: boolean
}

export type Point = {
  x: number
  y: number
}

export type BlockPickerRequest = {
  anchor: Rectangle
  mode: 'fill' | 'wrap' | 'replace' | 'add'
  address?: SlotAddress
  blockId?: string
  valueNames?: BlockMenuOption[] | null
}

export type BlockOptionMenuRequest = {
  anchor: Rectangle
  blockId: string
  name: BlockMenuName
}

export type BlockContextMenuRequest = {
  anchor: Rectangle
  blockId: string
}

type BlockExpressionWorkspaceHost = {
  type: ComputedRef<TableType>
  variables: ComputedRef<TableVariable[]>
  previewRow: Ref<number>
  evaluate: (node: TableNode, scope: BlockExpressionScope, row: number) => unknown
  addVariable: (variable: TableVariable) => void
  openVariable: (id: number, blockId: string) => void
}

export const NO_SCOPE: BlockExpressionScope = {
  row: false,
  value: false,
  repeat: false,
  change: false,
  table: false,
  unfiltered: false,
  parameters: null,
  slot: null
}

export const ROW_SCOPE: BlockExpressionScope = {
  ...NO_SCOPE,
  row: true
}

export const CELL_SCOPE: BlockExpressionScope = {
  ...NO_SCOPE,
  row: true,
  value: true
}

export const TABLE_SCOPE: BlockExpressionScope = {
  ...NO_SCOPE,
  table: true
}

export function getVariableScope(variable: TableVariable): BlockExpressionScope {
  return {
    ...NO_SCOPE,
    row: variable.kind === 'row',
    table: variable.kind === 'table' || variable.kind === 'all',
    unfiltered: variable.kind === 'all',
    parameters: variable.kind === 'function' ? variable.parameters : null
  }
}

export type BlockExpressionWorkspace = ReturnType<typeof createBlockExpressionWorkspace>

export function createBlockExpressionWorkspace(host: BlockExpressionWorkspaceHost) {
  const target = shallowRef<BlockExpressionTarget | null>(null)
  const area = shallowRef<HTMLElement | null>(null)
  const drag = shallowRef<BlockDrag | null>(null)
  const dragPosition = shallowRef<Point>({ x: 0, y: 0 })
  const dropAddress = shallowRef<SlotAddress | null>(null)
  const selected = ref<string | null>(null)
  const picker = shallowRef<BlockPickerRequest | null>(null)
  const contextMenu = shallowRef<BlockContextMenuRequest | null>(null)
  const optionMenu = shallowRef<BlockOptionMenuRequest | null>(null)
  const undoStack = shallowRef<BlockExpression[]>([])
  const redoStack = shallowRef<BlockExpression[]>([])

  const variables = host.variables
  const expression = computed(() => target.value?.read() ?? createBlockExpression())

  const draggedIds = computed(() => new Set(drag.value && !drag.value.isNew ? getBlocks(drag.value.block).map((block) => block.id) : []))

  function open(value: BlockExpressionTarget) {
    if (target.value?.key === value.key) return

    closeMenus()

    target.value = value
    selected.value = null
    undoStack.value = []
    redoStack.value = []
  }

  function close(key?: symbol) {
    if (key && target.value?.key !== key) return

    closeMenus()

    target.value = null
    selected.value = null
  }

  function closeMenus() {
    picker.value = null
    contextMenu.value = null
    optionMenu.value = null
    drag.value = null
    dropAddress.value = null
  }

  function select(id: string | null) {
    selected.value = id
  }

  function openPicker(request: BlockPickerRequest | null) {
    contextMenu.value = null
    picker.value = request
  }

  function openContextMenu(request: BlockContextMenuRequest | null) {
    picker.value = null
    contextMenu.value = request
  }

  function openOptionMenu(request: BlockOptionMenuRequest | null) {
    optionMenu.value = request
  }

  function setArea(element: HTMLElement | null) {
    area.value = element
  }

  function change(apply: (draft: BlockExpression) => void) {
    if (!target.value) return

    const draft = cloneData(expression.value)

    undoStack.value = [...undoStack.value, expression.value]
    redoStack.value = []

    apply(draft)
    nameLoops(draft, variables.value)

    target.value.write(draft)
  }

  function undo() {
    const previous = undoStack.value.at(-1)
    if (!previous || !target.value) return

    closeMenus()

    redoStack.value = [...redoStack.value, expression.value]
    undoStack.value = undoStack.value.slice(0, -1)

    target.value.write(previous)
  }

  function redo() {
    const next = redoStack.value.at(-1)
    if (!next || !target.value) return

    closeMenus()

    undoStack.value = [...undoStack.value, expression.value]
    redoStack.value = redoStack.value.slice(0, -1)

    target.value.write(next)
  }

  function getAccepts(address: SlotAddress): BlockValueType[] {
    if (address.parent === null) {
      return target.value?.accepts ?? []
    }

    const parent = findBlock(expression.value, address.parent)

    return (parent && getSlotPart(parent, address.index, variables.value)?.accepts) ?? []
  }

  function fits(node: TableNode, address: SlotAddress) {
    return fitsType(getNodeType(node, variables.value), getAccepts(address))
  }

  function canDrop(address: SlotAddress) {
    return drag.value !== null && !(address.parent !== null && draggedIds.value.has(address.parent)) && fits(drag.value.block, address)
  }

  function fillSlot(address: SlotAddress, node: TableNode) {
    change((draft) => setNode(draft, address, node))
  }

  function dropBlock(address: SlotAddress, block: TableBlock, isNew: boolean, point: Point) {
    change((draft) => {
      if (!isNew) {
        removeBlock(draft, block.id)
      }

      const previous = getNode(draft, address)

      setNode(draft, address, block)

      if (isBlock(previous)) {
        draft.loose.push({
          x: point.x + 40,
          y: point.y + 60,
          block: previous
        })
      }
    })
  }

  function placeLooseBlock(block: TableBlock, isNew: boolean, point: Point) {
    change((draft) => {
      if (!isNew) {
        removeBlock(draft, block.id)
      }

      draft.loose.push({
        x: Math.max(0, Math.round(point.x)),
        y: Math.max(0, Math.round(point.y)),
        block
      })
    })
  }

  function deleteBlock(id: string) {
    if (!findBlock(expression.value, id)) return

    change((draft) => removeBlock(draft, id))

    selected.value = null
  }

  function duplicateBlock(id: string, point: Point) {
    const block = findBlock(expression.value, id)

    if (block) {
      placeLooseBlock(copyBlock(block), true, point)
    }
  }

  function wrapBlock(id: string, wrapper: TableBlock) {
    const block = findBlock(expression.value, id)
    if (!block) return

    const index = findFittingSlot(wrapper, getNodeType(block, variables.value), variables.value)
    if (index === undefined) return

    change((draft) => {
      const inner = findBlock(draft, id) as TableBlock
      const outer = cloneData(wrapper)

      replaceBlock(draft, id, outer)
      outer.slots[index] = inner
    })
  }

  function replaceKeepingSlots(id: string, replacement: TableBlock) {
    change((draft) => {
      const previous = findBlock(draft, id)
      if (!previous) return

      const next = cloneData(replacement)

      for (const node of previous.slots) {
        if (node === null) continue

        const fitted = next.slots.map((entry, position) => (entry === null ? fitNode(node, getSlotPart(next, position, variables.value)?.accepts ?? [], variables.value) : null))
        const index = fitted.findIndex((entry) => entry !== null)

        if (index !== -1) {
          next.slots[index] = fitted[index]
        }
      }

      replaceBlock(draft, id, next)
    })
  }

  function setOption(id: string, name: BlockOptionName, value: string) {
    change((draft) => {
      const block = findBlock(draft, id)

      if (block) {
        block.options[name] = value
      }

      if (name === 'name' || name === 'local' || name === 'entity') {
        for (const entry of [draft.root, ...draft.loose.map((loose) => loose.block)].flatMap(getBlocks)) {
          const option = getLocalOption(entry)
          const reference = option ? entry.options[option] : undefined

          if (reference !== undefined) {
            entry.options.name = findBlock(draft, reference)?.options.name ?? entry.options.name
          }
        }
      }
    })
  }

  function setType(id: string, type: BlockId) {
    change((draft) => {
      const block = findBlock(draft, id)

      if (block) {
        changeBlockType(block, type, variables.value)
      }
    })
  }

  function addBlockGroup(id: string) {
    change((draft) => {
      const block = findBlock(draft, id)

      if (block) {
        addGroup(block, variables.value)
      }
    })
  }

  function removeBlockGroup(id: string, group: number) {
    change((draft) => {
      const block = findBlock(draft, id)

      if (block) {
        removeGroup(block, group, variables.value)
      }
    })
  }

  function moveBlockGroup(id: string, from: number, to: number) {
    change((draft) => {
      const block = findBlock(draft, id)

      if (block) {
        moveGroup(block, from, to, variables.value)
      }
    })
  }

  function isSlotInList(address: SlotAddress | undefined): boolean {
    if (!address || address.parent === null) return false

    const parent = findBlock(expression.value, address.parent)

    return !!parent && (!!getSlotPart(parent, address.index, variables.value)?.loop || isSlotInList(findAddress(expression.value, parent.id)))
  }

  function isInList(id: string) {
    return isSlotInList(findAddress(expression.value, id))
  }

  function getLocalDefiners(address: SlotAddress | undefined): TableBlock[] {
    if (!address || address.parent === null) return []

    const parent = findBlock(expression.value, address.parent)
    if (!parent) return []

    const above = getLocalDefiners(findAddress(expression.value, parent.id))
    const hasLocal = !!getSlotPart(parent, address.index, variables.value)?.hasLocal

    return hasLocal && parent.options.name ? [parent, ...above] : above
  }

  function getBlocksReadingOutside(block: TableBlock) {
    const found: TableBlock[] = []
    const inside = new Set(getBlocks(block).map((entry) => entry.id))

    const collect = (node: TableNode, inList: boolean) => {
      if (!isBlock(node)) return

      const reads = getBlockReads(node)
      const option = getLocalOption(node)
      const reference = option ? node.options[option] : undefined

      if (reads === 'cell' || reads === 'row' || (reads === 'loop' && !inList) || (reference !== undefined && !inside.has(reference))) {
        found.push(node)
      }

      node.slots.forEach((child, index) => collect(child, inList || !!getSlotPart(node, index, variables.value)?.loop))
    }

    collect(block, false)

    return found
  }

  const canSaveAsVariable = (block: TableBlock) => getBlocksReadingOutside(block).length === 0

  const canSaveAsFunction = (block: TableBlock) => !getBlocksReadingOutside(block).some((entry) => getBlockReads(entry) === 'row')

  function createVariable(variable: Pick<TableVariable, 'kind' | 'parameters' | 'expression'>): TableVariable {
    const id = Math.max(0, ...variables.value.map((entry) => entry.id)) + 1

    return {
      ...variable,
      id,
      name: `${variable.kind === 'function' ? 'function' : 'variable'}_${id}`
    }
  }

  function saveAsVariable(id: string) {
    const block = findBlock(expression.value, id)
    if (!block) return

    const scope = target.value?.scope
    const variable = createVariable({
      kind: scope?.row || scope?.parameters || isInList(id) ? 'row' : 'table',
      parameters: [],
      expression: createBlockExpression(copyBlock(block))
    })

    host.addVariable(variable)

    const replacement = createBlock('table_variable', { variable: String(variable.id) })

    change((draft) => replaceBlock(draft, id, replacement))

    host.openVariable(variable.id, replacement.id)
  }

  function saveAsFunction(id: string) {
    const block = findBlock(expression.value, id)
    if (!block) return

    const isSame = (a: TableBlock, b: TableBlock) => a.type === b.type && (Object.keys({ ...a.options, ...b.options }) as BlockOptionName[]).every((key) => a.options[key] === b.options[key])
    const argumentBlocks = getBlocksReadingOutside(block).filter((entry, index, entries) => entries.findIndex((other) => isSame(entry, other)) === index)
    const readingIds = getBlocksReadingOutside(block).map((entry) => entry.id)

    const body = createBlockExpression(cloneData(block))

    for (const readingId of readingIds) {
      const inner = findBlock(body, readingId) as TableBlock
      const index = argumentBlocks.findIndex((entry) => isSame(entry, inner))

      replaceBlock(body, readingId, createBlock('parameter', { parameter: String(index) }))
    }

    const own = target.value?.scope.parameters ?? []
    const variable = createVariable({
      kind: 'function',
      parameters: argumentBlocks.map((entry) => (entry.type === 'parameter' ? own[Number(entry.options.parameter)] : getLocalOption(entry) ? (entry.options.name ?? '') : entry.type)),
      expression: isBlock(body.root) ? createBlockExpression(copyBlock(body.root)) : body
    })

    host.addVariable(variable)

    const call = createBlock(
      'table_function',
      { function: String(variable.id) },
      argumentBlocks.map((entry) => copyBlock({ ...entry, slots: [] }))
    )

    change((draft) => replaceBlock(draft, id, call))

    host.openVariable(variable.id, call.id)
  }

  function evaluate(node: TableNode) {
    return target.value ? host.evaluate(node, target.value.scope, host.previewRow.value) : undefined
  }

  return {
    tableType: host.type,
    variables,
    target,
    expression,
    area,
    drag,
    dragPosition,
    dropAddress,
    selected,
    picker,
    contextMenu,
    optionMenu,
    draggedIds,
    open,
    close,
    closeMenus,
    select,
    openPicker,
    openContextMenu,
    openOptionMenu,
    setArea,
    undo,
    redo,
    getAccepts,
    canDrop,
    fillSlot,
    dropBlock,
    placeLooseBlock,
    deleteBlock,
    duplicateBlock,
    wrapBlock,
    replaceKeepingSlots,
    setOption,
    setType,
    addBlockGroup,
    removeBlockGroup,
    moveBlockGroup,
    isSlotInList,
    isInList,
    getLocalDefiners,
    canSaveAsVariable,
    canSaveAsFunction,
    saveAsVariable,
    saveAsFunction,
    evaluate,
    openVariable: host.openVariable
  }
}
