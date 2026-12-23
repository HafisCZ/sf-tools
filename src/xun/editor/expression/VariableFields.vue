<template>
  <SettingsRow :label="localize.global('stats.player.name')">
    <SFInput v-model="name" size="sm" :aria-label="localize.global('stats.player.name')" />
  </SettingsRow>
  <SettingsRow :label="localize('kind')">
    <SFSelect v-model="kind" size="sm" :aria-label="localize('kind')" :options="kindOptions">
      <template #value="{ option }">{{ option.label }}</template>
    </SFSelect>
  </SettingsRow>
  <SettingsRow v-if="props.variable.kind === 'function'" :label="localize('parameters')">
    <ParameterList v-model="parameters" @remove="props.editor.removeParameter(props.variable.id, $event)" />
  </SettingsRow>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import type { TableVariable, TableVariableKind } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import ParameterList from '~/xun/editor/expression/ParameterList.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'

defineOptions({
  name: 'VariableFields'
})

const props = defineProps<{
  /**
   * The variable whose name, kind and parameters are set
   */
  variable: TableVariable
  /**
   * The editor the variable belongs to
   */
  editor: TableEditorState
}>()

const localize = useLocalize('tables')

const KINDS: TableVariableKind[] = ['row', 'table', 'all', 'constant', 'function']

const kindOptions = computed((): SelectOption<TableVariableKind>[] => KINDS.map((value) => ({ value, label: localize(`kind_${value}`), description: localize(`kind_${value}_description`) })))

const name = computed({
  get: () => props.variable.name,
  set: (value: string) => props.editor.updateVariable(props.variable.id, { name: value })
})

const kind = computed({
  get: () => props.variable.kind,
  set: (value: TableVariableKind) => props.editor.updateVariable(props.variable.id, { kind: value })
})

const parameters = computed({
  get: () => props.variable.parameters,
  set: (value: string[]) => props.editor.updateVariable(props.variable.id, { parameters: value })
})
</script>
