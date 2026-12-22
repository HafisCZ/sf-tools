<template>
  <div class="relative min-w-0 flex-1" @pointerdown.capture="activate">
    <div ref="area-ref" data-expression-workspace class="absolute inset-0 cursor-default overflow-auto bg-page bg-[radial-gradient(var(--color-line)_1px,transparent_1px)] bg-size-[20px_20px] bg-local" @pointerdown="startPan" @wheel="zoomWithWheel">
      <div :data-expression-surface="zoom" class="relative min-h-full w-max min-w-full origin-top-left pr-60 pb-40" :style="{ transform: `scale(${zoom})` }">
        <div class="flex flex-col items-start gap-2 px-6 pt-4">
          <span class="flex h-5 items-center gap-2.5">
            <span class="font-bold text-white">{{ workspace.target.value?.label }}</span>
            <slot name="result">
              <BlockResult :node="workspace.expression.value.root" :workspace="workspace" />
            </slot>
          </span>
          <BlockSlot :node="workspace.expression.value.root" :address="ROOT" :workspace="workspace" shape="value" :parameters="scope.parameters" root />
        </div>
        <div v-for="entry in workspace.expression.value.loose" :key="entry.block.id" class="pointer-events-none absolute pr-60 pb-40" :style="{ left: `${entry.x}px`, top: `${entry.y}px` }">
          <span :data-expression-loose="entry.block.id" class="pointer-events-auto flex items-center gap-3">
            <BlockPiece :block="entry.block" :workspace="workspace" :parameters="scope.parameters" />
            <BlockResult :node="entry.block" :workspace="workspace" />
          </span>
        </div>
      </div>
    </div>
    <div class="absolute right-4 bottom-4 flex overflow-hidden rounded-md border border-line bg-surface">
      <SFButton variant="ghost" icon class="rounded-none!" :aria-label="localize.global('general.zoom_out')" :title="localize.global('general.zoom_out')" :disabled="zoom <= ZOOM_MINIMUM" @click="changeZoom(-1)">
        <SFIcon name="minus" />
      </SFButton>
      <SFButton variant="ghost" icon class="rounded-none!" :aria-label="localize.global('general.zoom_in')" :title="localize.global('general.zoom_in')" :disabled="zoom >= ZOOM_MAXIMUM" @click="changeZoom(1)">
        <SFIcon name="plus" />
      </SFButton>
    </div>
    <Teleport to="body">
      <div v-if="workspace.drag.value" class="pointer-events-none fixed z-[1002] origin-top-left drop-shadow-2xl" :style="{ left: `${workspace.dragPosition.value.x}px`, top: `${workspace.dragPosition.value.y}px`, transform: `scale(${workspace.drag.value.isNew ? 1 : zoom})` }">
        <BlockPiece :block="ghost as TableBlock" :workspace="workspace" :parameters="scope.parameters" readonly />
      </div>
      <BlockPicker
        v-if="workspace.picker.value"
        :key="`${workspace.picker.value.mode}-${workspace.picker.value.anchor.left}-${workspace.picker.value.anchor.top}`"
        :anchor="workspace.picker.value.anchor"
        :workspace="workspace"
        :drop-workspaces="props.dropWorkspaces"
        :accepts="pickerAccepts"
        :scope="scope"
        :initial-search="pickerSearch"
        :blocks-only="workspace.picker.value.mode === 'wrap' || workspace.picker.value.mode === 'add'"
        :filter="pickerFilter"
        :value-names="workspace.picker.value.valueNames"
        :in-list="pickerInList"
        :parameters="scope.parameters"
        :locals="pickerLocals"
        @select="applyPick"
        @close="workspace.openPicker(null)"
      />
      <BlockOptionPicker
        v-if="workspace.optionMenu.value && optionBlock"
        :anchor="workspace.optionMenu.value.anchor"
        :options="getAvailableOptions(optionBlock, workspace.optionMenu.value.name)"
        :value="getCurrentOption(optionBlock, workspace.optionMenu.value.name)"
        :describe="describeOption"
        :dot="getCategoryColor(getBlockCategory(optionBlock.type))"
        @select="selectOption"
        @close="workspace.openOptionMenu(null)"
      />
      <SFDropdownMenu v-if="workspace.contextMenu.value" :anchor="workspace.contextMenu.value.anchor" :items="contextMenuItems" float="right" position="bottom" @close="workspace.openContextMenu(null)" />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import { type DropdownItem } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { clamp, cloneData } from '@utils/utils'
import { BLOCKS, getBlockCategory, getFamilyMembers, getLocalOption, getMenuOptions, getNodeType, isBlock } from '~/xun/configuration/blocks'
import { getCategoryColor } from '~/xun/configuration/definitions/categories'
import type { BlockMenuName } from '~/xun/configuration/definitions/types'
import { changeBlockType, copyBlock, findAddress, findBlock, findFittingSlot, findNextEmptySlot, getNode, isComplete, type SlotAddress } from '~/xun/configuration/block-expression'
import type { BlockMenuOption, BlockValueType, TableBlock, TableNode } from '~/xun/configuration/types'
import { createLocalBlocks } from '~/xun/editor/expression/available-blocks'
import BlockOptionPicker from '~/xun/editor/expression/BlockOptionPicker.vue'
import BlockPicker from '~/xun/editor/expression/BlockPicker.vue'
import BlockPiece from '~/xun/editor/expression/BlockPiece.vue'
import BlockResult from '~/xun/editor/expression/BlockResult.vue'
import BlockSlot from '~/xun/editor/expression/BlockSlot.vue'
import { followPointer, getSurfacePoint } from '~/xun/editor/expression/drag'
import { describeValue } from '~/xun/editor/expression/forms'
import { NO_SCOPE, type BlockExpressionWorkspace } from '~/xun/editor/expression/workspace'

defineOptions({
  name: 'BlockExpressionPane'
})

const props = defineProps<{
  /**
   * Workspace shown in the pane
   */
  workspace: BlockExpressionWorkspace
  /**
   * Workspaces a picked piece can be dragged into, this one first
   */
  dropWorkspaces: BlockExpressionWorkspace[]
  /**
   * The pane takes the keys
   */
  active?: boolean
}>()

const emit = defineEmits<{
  /**
   * The pane was pressed, it should take the keys
   */
  activate: []
}>()

defineSlots<{
  /**
   * What the expression gives, its own result when not set
   */
  result?(): unknown
}>()

const localize = useLocalize('tables')

const ROOT = {
  parent: null,
  index: 0
}

const ZOOM_MINIMUM = 0.5
const ZOOM_MAXIMUM = 1.5

const workspace = props.workspace

const areaElement = useTemplateRef('area-ref')

const zoom = ref(1)

const scope = computed(() => workspace.target.value?.scope ?? NO_SCOPE)

const ghost = computed(() => workspace.drag.value && copyBlock(workspace.drag.value.block))

const optionBlock = computed(() => (workspace.optionMenu.value ? findBlock(workspace.expression.value, workspace.optionMenu.value.blockId) : undefined))
const pickerBlock = computed(() => (workspace.picker.value?.blockId ? findBlock(workspace.expression.value, workspace.picker.value.blockId) : undefined))

const pickerAddress = computed(() => {
  const picker = workspace.picker.value

  return picker?.address ?? (picker?.blockId ? findAddress(workspace.expression.value, picker.blockId) : undefined)
})

const pickerAccepts = computed((): BlockValueType[] => (pickerAddress.value ? workspace.getAccepts(pickerAddress.value) : ['any']))

const pickerLocals = computed(() => createLocalBlocks(workspace.getLocalDefiners(pickerAddress.value), workspace.tableType.value))

const pickerSearch = computed(() => {
  const address = workspace.picker.value?.address
  const node = address ? getNode(workspace.expression.value, address) : null

  return node === null || isBlock(node) || typeof node.value === 'boolean' || workspace.picker.value?.valueNames ? '' : String(node.value)
})

const pickerInList = computed(() => {
  const picker = workspace.picker.value
  const address = picker?.address

  if (picker?.blockId) {
    return workspace.isInList(picker.blockId)
  }

  return !!address && workspace.isSlotInList(address)
})

const pickerFilter = computed(() => {
  const block = pickerBlock.value
  if (workspace.picker.value?.mode !== 'wrap' || !block) return undefined

  const type = getNodeType(block, workspace.variables.value)

  return (candidate: TableBlock) => findFittingSlot(candidate, type, workspace.variables.value) !== undefined
})

const contextMenuItems = computed((): DropdownItem[] => {
  const request = workspace.contextMenu.value
  const block = request ? findBlock(workspace.expression.value, request.blockId) : undefined
  if (!request || !block) return []

  const id = block.id
  const point = getSurfacePoint(areaElement.value, request.anchor.left, request.anchor.bottom + 40)

  const edit: DropdownItem[] =
    block.type === 'table_function' || block.type === 'table_variable'
      ? [{ label: localize(block.type === 'table_function' ? 'edit_function' : 'edit_variable'), action: () => workspace.openVariable(Number(block.type === 'table_function' ? block.options.function : block.options.variable), id) }, { type: 'divider' }]
      : []

  return [
    ...edit,
    { label: localize('put_around'), action: () => openBlockPicker('wrap', id) },
    { label: localize('replace_with'), action: () => openBlockPicker('replace', id) },
    { label: localize('take_out'), disabled: !findAddress(workspace.expression.value, id), action: () => workspace.placeLooseBlock(block, false, point) },
    { label: localize('duplicate'), action: () => workspace.duplicateBlock(id, point) },
    { label: localize('save_as_variable'), disabled: !workspace.canSaveAsVariable(block), action: () => workspace.saveAsVariable(id) },
    { label: localize('save_as_function'), disabled: !workspace.canSaveAsFunction(block), action: () => workspace.saveAsFunction(id) },
    { type: 'divider' },
    { label: localize.global('general.delete'), action: () => workspace.deleteBlock(id) }
  ]
})

onMounted(() => {
  workspace.setArea(areaElement.value)

  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  workspace.setArea(null)

  window.removeEventListener('keydown', handleKeydown)
})

function activate() {
  if (!props.active) {
    emit('activate')
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (!props.active || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return

  if ((event.key === 'Delete' || event.key === 'Backspace') && workspace.selected.value) {
    event.preventDefault()
    workspace.closeMenus()
    workspace.deleteBlock(workspace.selected.value)
    return
  }

  if (!event.ctrlKey && !event.metaKey) return

  const key = event.key.toLowerCase()

  if (key === 'z' && !event.shiftKey) {
    event.preventDefault()
    workspace.undo()
  } else if (key === 'y' || key === 'z') {
    event.preventDefault()
    workspace.redo()
  }
}

function startPan(event: PointerEvent) {
  const area = areaElement.value
  if (!area || event.button !== 0 || event.offsetX > area.clientWidth) return

  workspace.select(null)

  const left = area.scrollLeft
  const top = area.scrollTop

  followPointer(event, (moveEvent) => {
    area.scrollTo({
      left: left + event.clientX - moveEvent.clientX,
      top: top + event.clientY - moveEvent.clientY
    })
  })
}

function openBlockPicker(mode: 'wrap' | 'replace', blockId: string) {
  const anchor = workspace.contextMenu.value?.anchor

  if (anchor) {
    workspace.openPicker({ mode, blockId, anchor })
  }
}

function applyPick(node: TableNode, keyboard: boolean) {
  const picker = workspace.picker.value

  workspace.openPicker(null)

  if (!picker) return

  const value = isBlock(node) ? copyBlock(node) : node
  const address = picker.address ?? (picker.blockId ? findAddress(workspace.expression.value, picker.blockId) : undefined)

  if (picker.mode === 'add') {
    if (isBlock(value)) {
      workspace.placeLooseBlock(value, true, getFreePoint())

      void showLoose(value.id)
    }

    return
  }

  if (picker.address) {
    workspace.fillSlot(picker.address, value)
  } else if (picker.blockId && picker.mode === 'wrap' && isBlock(value)) {
    workspace.wrapBlock(picker.blockId, value)
  } else if (picker.blockId && isBlock(value)) {
    workspace.replaceKeepingSlots(picker.blockId, value)
  } else if (address) {
    workspace.fillSlot(address, value)
  }

  if (keyboard) {
    void openNextSlot(isBlock(value) ? value.id : address)
  }
}

function getFreePoint() {
  const area = areaElement.value
  const surface = area?.querySelector('[data-expression-surface]')
  if (!area || !surface) return { x: 24, y: 24 }

  const parts = [surface.firstElementChild, ...surface.querySelectorAll('[data-expression-loose]')]
  const bottom = Math.max(...parts.map((part) => part?.getBoundingClientRect().bottom ?? 0))

  return getSurfacePoint(area, area.getBoundingClientRect().left + 24, bottom + 24)
}

async function showLoose(id: string) {
  await nextTick()

  const area = areaElement.value
  const element = area?.querySelector(`[data-expression-loose="${id}"]`)
  if (!area || !element) return

  const overflow = element.getBoundingClientRect().bottom - area.getBoundingClientRect().bottom

  if (overflow > 0) {
    area.scrollTop += overflow + 24
  }
}

async function openNextSlot(placed: SlotAddress | string | undefined) {
  if (placed === undefined) return

  await nextTick()

  const address = findNextEmptySlot(workspace.expression.value, placed, workspace.variables.value)
  if (!address) return

  const button = areaElement.value?.querySelector<HTMLElement>(`[data-expression-parent="${address.parent ?? ''}"][data-expression-slot="${address.index}"] button`)

  button?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  button?.click()
}

function getAvailableOptions(block: TableBlock, name: BlockMenuName): BlockMenuOption[] {
  const options = getMenuOptions(block, name, {
    variables: workspace.variables.value,
    parameters: scope.value.parameters,
    tableType: workspace.tableType.value,
    table: scope.value.table
  })
  if (name === 'type' || !BLOCKS[block.type].menus?.[name]?.locals) return options

  const locals = workspace.getLocalDefiners(findAddress(workspace.expression.value, block.id)).map((entry) => ({ value: entry.id, label: entry.options.name ?? '' }))

  return [...options.filter((option) => getLocalOption(block) !== name || option.value !== block.options[name]), ...locals]
}

function describeOption(value: string) {
  const block = optionBlock.value
  const name = workspace.optionMenu.value?.name
  if (!block || !name) return { text: '', image: false }

  const variables = workspace.variables.value
  const swapped = cloneData(block)

  if (name === 'type') {
    const type = getFamilyMembers(block).find((member) => member === value)

    if (type) {
      changeBlockType(swapped, type, variables)
    }
  } else {
    swapped.options[name] = value
  }

  const text = isComplete(swapped, variables) ? describeValue(workspace.evaluate(swapped)) : undefined

  return {
    text: text ?? '',
    image: getNodeType(swapped, variables) === 'image'
  }
}

function getCurrentOption(block: TableBlock, name: BlockMenuName) {
  return name === 'type' ? block.type : (block.options[name] ?? '')
}

function selectOption(value: string) {
  const request = workspace.optionMenu.value

  workspace.openOptionMenu(null)

  if (!request) return

  if (request.name !== 'type') {
    workspace.setOption(request.blockId, request.name, value)
    return
  }

  const block = findBlock(workspace.expression.value, request.blockId)
  const type = block && getFamilyMembers(block).find((member) => member === value)

  if (type) {
    workspace.setType(request.blockId, type)
  }
}

function changeZoom(direction: number) {
  zoom.value = clamp(Math.round((zoom.value + direction * 0.1) * 10) / 10, ZOOM_MINIMUM, ZOOM_MAXIMUM)
}

function zoomWithWheel(event: WheelEvent) {
  if (!event.ctrlKey) return

  event.preventDefault()

  changeZoom(event.deltaY < 0 ? 1 : -1)
}
</script>
