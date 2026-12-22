<template>
  <EditorSidebar :title="props.target.title" closable @close="emit('close')">
    <div ref="panes-ref" class="flex h-full flex-col">
      <div v-if="mainVariable" class="flex shrink-0 flex-col gap-2.5 border-b border-line px-5 py-3.5">
        <VariableFields :variable="mainVariable" :editor="props.editor" />
      </div>
      <BlockExpressionPane :workspace="main" :drop-workspaces="getDropWorkspaces(main)" :active="active === main" @activate="activate(main)" />
      <template v-if="variableWorkspace.target.value && variable">
        <div class="relative z-10 h-px shrink-0 bg-line-strong">
          <span class="absolute -top-1.25 left-1/2 h-2.75 w-14 -translate-x-1/2 cursor-ns-resize touch-none rounded-full border border-line-strong bg-surface" @pointerdown="startSplit" />
        </div>
        <section class="flex min-h-0 shrink-0 flex-col" :style="{ height: variablePaneHeight === null ? '50%' : `${variablePaneHeight}px` }" :aria-label="variablePaneTitle">
          <div class="flex flex-col gap-2 border-b border-line py-2.5 pr-3 pl-6">
            <div class="flex h-7 items-center justify-between gap-2">
              <SFHeading level="6">{{ variablePaneTitle }}</SFHeading>
              <SFButton variant="ghost" icon class="size-7! min-h-0!" :aria-label="localize.global('dialog.shared.close')" :title="localize.global('dialog.shared.close')" @click="props.editor.closeVariable()">
                <SFIcon name="xmark" />
              </SFButton>
            </div>
            <VariableFields :variable="variable" :editor="props.editor" />
          </div>
          <BlockExpressionPane :workspace="variableWorkspace" :drop-workspaces="getDropWorkspaces(variableWorkspace)" :active="active === variableWorkspace" @activate="activate(variableWorkspace)">
            <template v-if="isFunction" #result>
              <BlockResult :node="call" :workspace="main" />
            </template>
          </BlockExpressionPane>
        </section>
      </template>
    </div>
    <template #footer>
      <div class="flex h-10 shrink-0 items-center justify-between gap-4 border-t border-line pr-5 pl-2">
        <SFButton variant="ghost" size="sm" class="gap-1.5! px-2.5! font-normal!" :aria-pressed="active.picker.value?.mode === 'add'" @click="openAddPicker">
          <SFIcon name="plus" class="text-xs" />
          {{ localize('add_piece') }}
        </SFButton>
        <span v-if="rowOptions.length > 0 && readsRow" class="flex min-w-0 items-center gap-2">
          <span class="shrink-0 text-[13px] text-muted">{{ localize('results_for') }}</span>
          <SFSelect
            v-model="previewRow"
            :options="rowOptions"
            :page-size="50"
            :placeholder="localize.global('general.player')"
            :aria-label="localize('results_for')"
            search
            class="max-w-40 [&>button]:min-h-7! [&>button]:border-transparent! [&>button]:bg-transparent! [&>button]:px-2! [&>button]:py-0.5! [&>button]:text-[13px]! [&>button]:hover:bg-surface-hover!"
          />
        </span>
      </div>
    </template>
  </EditorSidebar>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { clamp } from '@utils/utils'
import { findBlock } from '~/xun/configuration/block-expression'
import type { TableEditorState } from '~/xun/editor/editor-state'
import EditorSidebar from '~/xun/editor/settings/EditorSidebar.vue'
import BlockResult from '~/xun/editor/expression/BlockResult.vue'
import { followPointer } from '~/xun/editor/expression/drag'
import BlockExpressionPane from '~/xun/editor/expression/BlockExpressionPane.vue'
import VariableFields from '~/xun/editor/expression/VariableFields.vue'
import type { BlockExpressionTarget, BlockExpressionWorkspace } from '~/xun/editor/expression/workspace'

defineOptions({
  name: 'BlockExpressionEditor'
})

const props = defineProps<{
  /**
   * The field being edited
   */
  target: BlockExpressionTarget
  /**
   * The editor the expression belongs to
   */
  editor: TableEditorState
}>()

const emit = defineEmits<{
  /**
   * The close button was clicked
   */
  close: []
}>()

const localize = useLocalize('tables')

const PANE_MINIMUM = 120

const main = props.editor.workspace
const variableWorkspace = props.editor.variableWorkspace

const panesElement = useTemplateRef('panes-ref')

const variablePaneHeight = ref<number | null>(null)

const active = shallowRef<BlockExpressionWorkspace>(main)

const variable = computed(() => props.editor.openedVariable.value)
const isFunction = computed(() => variable.value?.kind === 'function')
const variablePaneTitle = computed(() => localize(isFunction.value ? 'kind_function' : 'variable'))

const mainVariable = computed(() => {
  const id = props.target.variableId

  return id === undefined ? undefined : props.editor.variables.value.find((entry) => entry.id === id)
})

const call = computed(() => {
  const blockId = props.editor.openedFromBlockId.value

  return blockId ? (findBlock(main.expression.value, blockId) ?? null) : null
})

const previewRow = computed({
  get: () => props.editor.previewRow.value,
  set: (value: number) => props.editor.setPreviewRow(value)
})

const rowOptions = computed((): SelectOption<number>[] => props.editor.rowNames.value.map((name, index) => ({ value: index, label: name })))
const readsRow = computed(() => props.target.scope.row || !!variableWorkspace.target.value?.scope.row)

watch(
  () => variableWorkspace.target.value,
  (value) => {
    if (!value) {
      active.value = main
    }
  }
)

watch(mainVariable, (value) => {
  if (!value && props.target.variableId !== undefined) {
    emit('close')
  }
})

onBeforeUnmount(() => props.editor.closeVariable())

function getDropWorkspaces(workspace: BlockExpressionWorkspace) {
  return variableWorkspace.target.value ? [workspace, workspace === main ? variableWorkspace : main] : [workspace]
}

function activate(workspace: BlockExpressionWorkspace) {
  active.value.select(null)
  active.value = workspace
}

function openAddPicker(event: MouseEvent) {
  active.value.openPicker({
    mode: 'add',
    anchor: (event.currentTarget as HTMLElement).getBoundingClientRect()
  })
}

function startSplit(event: PointerEvent) {
  const panes = panesElement.value
  if (!panes) return

  followPointer(event, (moveEvent) => {
    const box = panes.getBoundingClientRect()

    variablePaneHeight.value = clamp(box.bottom - moveEvent.clientY, PANE_MINIMUM, box.height - PANE_MINIMUM)
  })
}
</script>
