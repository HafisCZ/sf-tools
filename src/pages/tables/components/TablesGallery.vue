<template>
  <div class="flex flex-col gap-5 px-6" :style="{ maxWidth: '1600px', marginInline: 'auto' }">
    <div class="flex items-center gap-1">
      <SFSelect v-model="typeFilter" :options="typeOptions" class="w-48">
        <template #option="{ option }">
          <span class="flex w-4 shrink-0 justify-center text-muted">
            <SFIcon :name="option.value === 'all' ? 'table-cells' : TYPE_ICONS[option.value]" />
          </span>
          {{ option.label }}
        </template>
      </SFSelect>
      <div class="w-80">
        <SFInput v-model="search" :placeholder="localize('search_tables')" :aria-label="localize('search_tables')" />
      </div>
      <SFButton variant="primary" class="ml-auto uppercase" @click="askCreate">
        <SFIcon name="plus" />
        {{ localize('new_table') }}
      </SFButton>
    </div>
    <div class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
      <TableCard v-for="table in shownTables" :key="table.id" :table="table" @open="emit('edit', table.id)" @action="runAction(table, $event)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useDialog } from '@utils/dialogs'
import { useLocalize } from '@utils/localization'
import { useSubmit } from '@utils/utils'
import TableCard from '~/pages/tables/components/TableCard.vue'
import TableCreateDialog from '~/pages/tables/dialogs/TableCreateDialog.vue'
import { askDelete, askDuplicate, copyTableText } from '~/pages/tables/table-actions'
import { useTableStore, type SavedTable } from '~/pages/tables/table-store'
import { searchTables, sortTables, TABLE_TYPES, TYPE_ICONS, type TableAction } from '~/pages/tables/utils'
import type { TableConfiguration, TableType } from '~/xun/configuration/types'

defineOptions({
  name: 'TablesGallery'
})

const emit = defineEmits<{
  /**
   * A table was opened to be edited
   */
  edit: [id: string]
}>()

const localize = useLocalize('tables')
const store = useTableStore()

const search = ref('')
const typeFilter = ref<TableType | 'all'>('all')

const typeOptions = computed((): SelectOption<TableType | 'all'>[] => [{ value: 'all', label: localize('every_type') }, ...TABLE_TYPES.map((type) => ({ value: type, label: localize(`types.${type}`) }))])

const shownTables = computed(() => {
  const type = typeFilter.value

  return sortTables(searchTables(store.tables.value, search.value).filter((table) => type === 'all' || table.configuration.type === type))
})

const { submit: create } = useSubmit(async function (configuration: TableConfiguration) {
  emit('edit', await store.create(configuration))
})

const { submit: runAction } = useSubmit(async function (table: SavedTable, action: TableAction) {
  switch (action) {
    case 'edit':
      emit('edit', table.id)
      break
    case 'duplicate': {
      const copy = await askDuplicate(table)

      if (copy) {
        await store.create(copy)
      }

      break
    }
    case 'pin':
      await store.setPinned(table.id, !table.pinned)
      break
    case 'default':
      await store.setDefault(table.id)
      break
    case 'export':
      await copyTableText(table)
      break
    case 'delete':
      if (await askDelete(table)) {
        await store.remove(table.id)
      }

      break
  }
})

function askCreate() {
  useDialog(
    TableCreateDialog,
    {},
    {
      callback: (configuration) => {
        if (configuration) {
          void create(configuration)
        }
      }
    }
  )
}
</script>
