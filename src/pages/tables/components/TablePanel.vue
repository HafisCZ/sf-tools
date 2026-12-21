<template>
  <div class="-mx-4 -mb-12">
    <TableEditor v-if="workspace.editing.value && draft && table" :key="workspace.editorKey.value" v-model="draft" :data="props.data">
      <template #actions>
        <SFButton variant="ghost" @click="workspace.stopEditing">{{ localize('discard') }}</SFButton>
        <SFButton variant="primary" class="uppercase" :disabled="workspace.isSaving.value ? 'loading' : !workspace.changed.value || draft.name.trim() === ''" @click="workspace.save(table.id, draft)">{{ localize.global('dialog.shared.save') }}</SFButton>
      </template>
    </TableEditor>
    <TableView v-else-if="table" :ref="setView" class="w-full! [&>table]:mx-auto!" :configuration="table.configuration" :data="props.data" :query="props.query" @open="emit('open', $event)" @menu="openMenu" />
    <EntityMenu ref="menu-ref" copy @scans="emit('scans', $event)" />
  </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import EntityMenu from '~/pages/tables/components/EntityMenu.vue'
import type { TableWorkspaceState } from '~/pages/tables/table-workspace'
import { type TableArray, type TableEntry } from '~/script/table'
import type { TableConfiguration } from '~/xun/configuration/types'
import TableEditor from '~/xun/editor/TableEditor.vue'
import { type TableQuery } from '~/xun/renderer/renderer'
import TableView from '~/xun/renderer/TableView.vue'

defineOptions({
  name: 'TablePanel'
})

const props = defineProps<{
  /**
   * The tables of the page, the open one is drawn or edited
   */
  workspace: TableWorkspaceState
  /**
   * Rows of the table
   */
  data?: TableArray
  /**
   * Sort and row limit that replace the ones of the table
   */
  query?: TableQuery | null
}>()

const emit = defineEmits<{
  /**
   * A row was clicked
   */
  open: [entry: TableEntry]
  /**
   * Show scans was picked in a row's menu, with the search that finds the guild or player
   */
  scans: [search: string]
}>()

const localize = useLocalize('tables')

const menu = useTemplateRef('menu-ref')

const workspace = props.workspace

const table = computed(() => workspace.table.value)

const draft = computed({
  get: () => workspace.draft.value,
  set: (value: TableConfiguration | null) => {
    workspace.draft.value = value
  }
})

function setView(view: unknown) {
  workspace.view.value = view as InstanceType<typeof TableView> | null
}

function openMenu(entry: TableEntry, anchor: Rectangle) {
  menu.value?.open(entry.current.Data, anchor)
}
</script>
