<template>
  <div class="flex flex-col gap-2.5 border-b border-line px-5 py-3.5">
    <div class="flex items-center justify-between gap-2">
      <SFHeading level="6">{{ localize('variables') }}</SFHeading>
      <SFButton variant="ghost" size="sm" class="-my-1.5 gap-1.5!" @click="add">
        <SFIcon name="plus" />
        {{ localize('add_variable') }}
      </SFButton>
    </div>
    <p v-if="variables.length === 0" class="text-muted">{{ localize('no_variables') }}</p>
    <div v-else class="flex flex-col gap-1 pl-3">
      <div v-for="variable in variables" :key="variable.id" class="group flex items-center gap-2 rounded-md pr-1" :class="isOpen(variable.id) ? 'bg-accent-tint' : 'focus-within:bg-surface-hover hover:bg-surface-hover'">
        <SFButton variant="ghost" class="min-w-0 flex-1 justify-start! gap-4! rounded-md! border-0! bg-transparent! py-1.5! pr-0! pl-2.5! text-left font-normal!" :aria-pressed="isOpen(variable.id)" @click="toggle(variable.id)">
          <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="flex min-w-0 items-center gap-2">
              <span class="shrink-0 rounded border border-line px-1.5 text-xs leading-4.5 font-normal text-muted">{{ localize(`kind_${variable.kind}`) }}</span>
              <span class="truncate font-bold" :class="isOpen(variable.id) ? 'text-accent' : 'text-white'">
                {{ variable.name.trim() || '?' }}<span v-if="variable.kind === 'function'" class="font-normal text-muted">({{ variable.parameters.join(', ') }})</span>
              </span>
            </span>
            <span class="truncate font-mono text-xs leading-4.5">
              <ScriptText :node="variable.expression.root" :parameters="getVariableScope(variable).parameters" :editor="props.editor" />
            </span>
          </span>
          <span v-if="VALUE_KINDS.includes(variable.kind)" class="shrink-0 text-[13px] text-muted tabular-nums">{{ describeValue(props.values[variable.id]) }}</span>
        </SFButton>
        <SFButton variant="ghost" icon class="size-7.5! min-h-0! shrink-0 border-0! p-0! text-xs! text-danger! opacity-0 group-hover:opacity-100 focus-visible:opacity-100" :aria-label="localize('delete_variable')" :title="localize('delete_variable')" @click="remove(variable.id)">
          <SFIcon name="trash" />
        </SFButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import { createBlockExpression } from '~/xun/configuration/block-expression'
import type { TableVariable, TableVariableKind } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { describeValue } from '~/xun/editor/expression/forms'
import ScriptText from '~/xun/editor/expression/ScriptText.vue'
import { getVariableScope, NO_SCOPE } from '~/xun/editor/expression/workspace'

defineOptions({
  name: 'VariableList'
})

const props = defineProps<{
  /**
   * Values of the whole table variables, by variable id
   */
  values: Record<string, unknown>
  /**
   * The editor the list is in
   */
  editor: TableEditorState
}>()

const variables = defineModel<TableVariable[]>({ required: true })

const localize = useLocalize('tables')

const VALUE_KINDS: TableVariableKind[] = ['table', 'all', 'constant']

const workspace = props.editor.workspace

function findVariable(id: number) {
  return props.editor.variables.value.find((variable) => variable.id === id)
}

function getTitle(variable: TableVariable | undefined) {
  if (!variable) return ''

  const title = variable.name.trim() || '?'

  return variable.kind === 'function' ? `${title}(${variable.parameters.join(', ')})` : title
}

function isOpen(id: number) {
  return workspace.target.value?.variableId === id
}

function open(id: number) {
  workspace.open({
    key: Symbol('Variable'),
    get title() {
      return getTitle(findVariable(id))
    },
    label: localize.global('dialog.profile_create.value'),
    accepts: ['any'],
    get scope() {
      const variable = findVariable(id)

      return variable ? getVariableScope(variable) : NO_SCOPE
    },
    read: () => findVariable(id)?.expression ?? createBlockExpression(),
    write: (expression) => props.editor.updateVariable(id, { expression }),
    variableId: id
  })
}

function toggle(id: number) {
  if (isOpen(id)) {
    workspace.close()
  } else {
    open(id)
  }
}

function getFreeName() {
  const base = localize('default_variable_name')
  const names = variables.value.map((variable) => variable.name)

  let number = 1

  while (names.includes(`${base} ${number}`)) {
    number++
  }

  return `${base} ${number}`
}

function add() {
  const id = Math.max(0, ...variables.value.map((variable) => variable.id)) + 1

  variables.value = [
    ...variables.value,
    {
      id,
      kind: 'row',
      name: getFreeName(),
      parameters: [],
      expression: createBlockExpression()
    }
  ]

  open(id)
}

function remove(id: number) {
  if (isOpen(id)) {
    workspace.close()
  }

  variables.value = variables.value.filter((variable) => variable.id !== id)
}
</script>
