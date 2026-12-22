import { computed, ref, shallowRef, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useDialog } from '@utils/dialogs'
import { isEqual, useSubmit } from '@utils/utils'
import TableCreateDialog from '~/pages/tables/dialogs/TableCreateDialog.vue'
import { askDelete, askDuplicate, copyTableText } from '~/pages/tables/table-actions'
import { useTableStore, type SavedTable } from '~/pages/tables/table-store'
import type { TableAction } from '~/pages/tables/utils'
import type { TableConfiguration, TableType } from '~/xun/configuration/types'
import type TableView from '~/xun/renderer/TableView.vue'

export type TableWorkspace = ReturnType<typeof useTableWorkspace>

/**
 * The tables of one page: which one is open, and the draft while it is edited
 */
export function useTableWorkspace(type: MaybeRefOrGetter<TableType>, identifier: MaybeRefOrGetter<string | undefined>, tableId: Ref<string | null>) {
  const store = useTableStore()

  const draft = shallowRef<TableConfiguration | null>(null)
  const original = shallowRef<TableConfiguration | null>(null)
  const editedId = ref<string | null>(null)
  const editorKey = ref(0)
  const view = shallowRef<InstanceType<typeof TableView> | null>(null)

  const tables = computed(() => store.getTables(toValue(type)))

  const table = computed(() => {
    const pageIdentifier = toValue(identifier)

    return tables.value.find((entry) => entry.id === tableId.value) ?? tables.value.find((entry) => pageIdentifier !== undefined && entry.defaultFor.includes(pageIdentifier)) ?? tables.value.find((entry) => entry.default) ?? tables.value.at(0)
  })

  const editing = computed(() => editedId.value !== null && editedId.value === table.value?.id)

  const changed = computed(() => editing.value && !isEqual(draft.value, original.value))

  const { submit: save, isSubmitting: isSaving } = useSubmit(async function (id: string, configuration: TableConfiguration) {
    await store.save(id, {
      ...configuration,
      name: configuration.name.trim(),
      description: configuration.description.trim()
    })

    stopEditing()
  })

  const { submit: create } = useSubmit(async function (configuration: TableConfiguration, editNew: boolean) {
    stopEditing()

    const id = await store.create(configuration)

    tableId.value = id

    const created = store.getTable(id)
    if (created && editNew) {
      startEditing(created)
    }
  })

  const { submit: runAction } = useSubmit(async function (entry: SavedTable, action: TableAction) {
    const pageIdentifier = toValue(identifier)

    tableId.value = table.value?.id ?? null

    switch (action) {
      case 'edit':
        edit(entry)
        break
      case 'duplicate': {
        const copy = await askDuplicate(entry)

        if (copy) {
          await create(copy, false)
        }

        break
      }
      case 'pin':
        await store.setPinned(entry.id, !entry.pinned)
        break
      case 'default':
        await store.setDefault(entry.id)
        break
      case 'default-here':
        if (pageIdentifier !== undefined) {
          await store.setDefaultFor(entry.id, pageIdentifier, !entry.defaultFor.includes(pageIdentifier))
        }

        break
      case 'export':
        await copyTableText(entry)
        break
      case 'delete':
        if (await askDelete(entry)) {
          await store.remove(entry.id)
        }

        break
    }
  })

  function startEditing(entry: SavedTable) {
    original.value = entry.configuration
    draft.value = entry.configuration
    editedId.value = entry.id
    editorKey.value++
  }

  function stopEditing() {
    editedId.value = null
    draft.value = null
    original.value = null
  }

  function select(id: string) {
    if (id === table.value?.id) return

    stopEditing()

    tableId.value = id
  }

  function edit(entry: SavedTable) {
    if (editedId.value === entry.id) return

    tableId.value = entry.id

    startEditing(entry)
  }

  function askCreate() {
    useDialog(
      TableCreateDialog,
      { type: toValue(type) },
      {
        callback: (configuration?: TableConfiguration) => {
          if (configuration) {
            void create(configuration, true)
          }
        }
      }
    )
  }

  return {
    tables,
    table,
    draft,
    editorKey,
    view,
    editing,
    changed,
    isSaving,
    save,
    stopEditing,
    select,
    edit,
    askCreate,
    runAction
  }
}
