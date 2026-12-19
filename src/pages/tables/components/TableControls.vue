<template>
  <div class="flex shrink-0 flex-col items-end">
    <ScanSelects v-if="props.options.length > 0" v-model:timestamp="timestamp" v-model:reference="reference" :options="props.options" :disabled="props.scanDisabled" @change="emit('change')" />
    <div class="flex items-center gap-1">
      <TableActions v-if="props.actions" :workspace="workspace" :disabled="props.tableDisabled" />
      <TableDropdown :tables="workspace.tables.value" :active="workspace.table.value" :identifier="props.identifier" :disabled="props.tableDisabled" class="w-117" @select="workspace.select" @create="workspace.askCreate" @action="workspace.runAction" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { type SelectOption } from '@utils/components'
import ScanSelects from '~/pages/tables/components/ScanSelects.vue'
import TableActions from '~/pages/tables/components/TableActions.vue'
import TableDropdown from '~/pages/tables/components/TableDropdown.vue'
import type { TableWorkspaceState } from '~/pages/tables/table-workspace'

defineOptions({
  name: 'TableControls'
})

const props = defineProps<{
  /**
   * The tables of the page the dropdown switches between
   */
  workspace: TableWorkspaceState
  /**
   * Guild or player the page shows, lets a table become its own default
   */
  identifier?: string
  /**
   * Selectable scans, newest first
   */
  options: SelectOption<number>[]
  /**
   * Shows the picked scans but does not let them be changed
   */
  scanDisabled?: boolean
  /**
   * Shows the open table but does not let it be changed
   */
  tableDisabled?: boolean
  /**
   * Puts the table buttons in front of the dropdown
   */
  actions?: boolean
}>()

const emit = defineEmits<{
  /**
   * The scan or the compared scan was changed by the user
   */
  change: []
}>()

const timestamp = defineModel<number>('timestamp', { required: true })
const reference = defineModel<number>('reference', { required: true })

const workspace = props.workspace
</script>
