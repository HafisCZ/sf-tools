import { shallowRef, type ShallowRef } from 'vue'
import { useDialog, useFilePicker } from '@utils/dialogs'
import { useLoader } from '@utils/loader'
import { globalLocalize } from '@utils/localization'
import { useErrorToast } from '@utils/toasts'
import { getErrorMessage, sortDescending } from '@utils/utils'
import { Logger } from '~/core/logger'
import { type GroupModel } from '~/core/models/group'
import { type PlayerModel } from '~/core/models/player'
import { HYDRA_PROFILE, SELF_PROFILE, type DatabaseProfile } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import EndpointDialog from '~/endpoint/EndpointDialog.vue'

export type Selector<TEntry> = {
  entries: ShallowRef<TEntry[]>
  load: () => Promise<void>
  importFiles: () => void
  importEndpoint: () => void
}

function createSelector<TEntry extends PlayerModel | GroupModel>(profile: DatabaseProfile, getEntries: () => TEntry[]): Selector<TEntry> {
  const entries = shallowRef<TEntry[]>([])
  const loader = useLoader()

  let loading: Promise<void> | undefined

  async function reload() {
    loader.start()

    try {
      await DatabaseManager.load(profile)

      entries.value = sortDescending(getEntries(), (entry) => entry.Timestamp)
    } catch (e) {
      useErrorToast(globalLocalize('database.open_error.title'), globalLocalize('database.open_error.message'))
      Logger.error(e, 'Database could not be opened!')
    } finally {
      loader.stop()
    }
  }

  async function readFiles(files: File[]) {
    loader.start({ progress: true })

    let filesDone = 0

    await Promise.all(
      files.map(async (file) => {
        try {
          await DatabaseManager.import(await file.text(), file.lastModified)
        } catch (e) {
          useErrorToast(globalLocalize('database.import_error'), getErrorMessage(e))
          Logger.error(e, 'Error occured while trying to import a file!')
        }

        loader.progress(++filesDone / files.length)
      })
    )

    await reload()
  }

  return {
    entries,
    load: () => (loading ??= reload()),
    importFiles: () => useFilePicker({ accept: '.har,.json', multiple: true, callback: (files) => void readFiles(files) }),
    importEndpoint: () => {
      useDialog(
        EndpointDialog,
        { allowTemporary: true },
        {
          callback: (imported) => {
            if (imported) {
              void reload()
            }
          }
        }
      )
    }
  }
}

export const characterSelector = createSelector(SELF_PROFILE, () => DatabaseManager.getLatestPlayers())

export const guildSelector = createSelector(HYDRA_PROFILE, () => Object.values(DatabaseManager.Groups).flatMap((group) => group.List.find((entry) => entry.Own) ?? []))
