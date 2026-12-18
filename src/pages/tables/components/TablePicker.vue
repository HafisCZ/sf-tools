<template>
  <div class="flex items-center gap-1">
    <TableDropdown :tables="workspace.tables.value" :active="table" :identifier="props.identifier" class="max-w-160 min-w-0 flex-1" @select="workspace.select" @create="workspace.askCreate" @action="workspace.runAction" />
    <SFTooltip v-if="table && !workspace.editing.value" :content="localize('edit_table')">
      <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('edit_table')" @click="workspace.edit(table)">
        <SFIcon name="pen-to-square" />
      </SFButton>
    </SFTooltip>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { useLocalize } from '@utils/localization'
import TableDropdown from '~/pages/tables/components/TableDropdown.vue'
import type { TableWorkspaceState } from '~/pages/tables/table-workspace'

defineOptions({
  name: 'TablePicker'
})

const props = defineProps<{
  /**
   * The tables of the page the picker switches between
   */
  workspace: TableWorkspaceState
  /**
   * Guild or player the page shows, lets a table become its own default
   */
  identifier?: string
}>()

const localize = useLocalize('tables')

const workspace = props.workspace

const table = computed(() => workspace.table.value)
</script>
