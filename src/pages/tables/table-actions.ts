import { useDialog } from '@utils/dialogs'
import { useLocalize } from '@utils/localization'
import { useSuccessToast } from '@utils/toasts'
import { copyText } from '@utils/utils'
import TableConfirmDialog from '~/pages/tables/dialogs/TableConfirmDialog.vue'
import TableDuplicateDialog from '~/pages/tables/dialogs/TableDuplicateDialog.vue'
import type { SavedTable } from '~/pages/tables/table-store'
import { writeTableText } from '~/pages/tables/utils'
import type { TableConfiguration } from '~/xun/configuration/types'

export function askDuplicate(table: SavedTable) {
  return new Promise<TableConfiguration | undefined>((resolve) => {
    useDialog(
      TableDuplicateDialog,
      { configuration: table.configuration },
      {
        callback: resolve
      }
    )
  })
}

export function askDelete(table: SavedTable) {
  const localize = useLocalize('tables')

  return new Promise<boolean>((resolve) => {
    useDialog(
      TableConfirmDialog,
      {
        title: localize('delete_title', { name: table.configuration.name }),
        message: localize('delete_message'),
        confirm: localize.global('general.delete'),
        cancel: localize.global('dialog.shared.cancel')
      },
      {
        callback: (confirmed) => resolve(confirmed === true)
      }
    )
  })
}

export async function exportTable(table: SavedTable) {
  const localize = useLocalize('tables')

  await copyText(writeTableText(table.configuration))

  useSuccessToast(localize('copied'), localize('copied_message'))
}
