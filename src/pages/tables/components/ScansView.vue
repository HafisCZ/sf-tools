<template>
  <div>
    <ListHeader image="/res/backgrounds/registration.webp">
      <div class="flex justify-between gap-6 max-md:gap-2">
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <FilterInput v-model="filter" :placeholder="isPhone ? localize('filter_short') : localize('filter')" :language="language" class="max-w-160" @change="applyFilter" />
          <div class="flex h-9.5 items-center gap-1">
            <SFTooltip :content="localize('tags')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('tags')" :disabled="selected.size === 0" @click="tagSelected">
                <SFIcon name="tags" />
              </SFButton>
            </SFTooltip>
            <SFTooltip :content="localize('export')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('export')" :disabled="selected.size === 0" @click="exportSelected">
                <SFIcon name="download" />
              </SFButton>
            </SFTooltip>
            <SFTooltip :content="localize('merge')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('merge')" :disabled="isMerging ? 'loading' : selected.size < 2" @click="mergeSelected">
                <SFIcon name="object-group" />
              </SFButton>
            </SFTooltip>
            <SFTooltip :content="localize('delete')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :class="{ 'text-danger!': selected.size > 0 }" :aria-label="localize('delete')" :disabled="isDeleting ? 'loading' : selected.size === 0" @click="deleteSelected">
                <SFIcon name="trash-can" />
              </SFButton>
            </SFTooltip>
            <template v-if="selected.size > 0">
              <span class="mx-1.5 h-5 w-px bg-line-strong" />
              <span class="font-bold whitespace-nowrap text-white">{{ localize('selected', { items: countItems('scan', selected.size) }) }}</span>
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5 text-muted!" :aria-label="localize('clear_selection')" @click="clearSelection">
                <SFIcon name="xmark" />
              </SFButton>
            </template>
          </div>
        </div>
        <div class="flex shrink-0 flex-col items-end gap-3">
          <SFButton ref="add-ref" variant="primary" class="uppercase" aria-haspopup="menu" :aria-expanded="addOpen" :disabled="isImporting && 'loading'" @click="toggleAdd">
            <SFIcon name="plus" />
            <span class="max-md:hidden">{{ localize('add') }}</span>
          </SFButton>
          <span class="flex h-9.5 items-center whitespace-nowrap text-muted" :class="{ 'max-md:hidden': selected.size > 0 }">{{ countText }}</span>
        </div>
      </div>
    </ListHeader>
    <SFTable v-if="scans.length > 0" dense fixed class="mx-auto mt-3 w-300 max-w-full [&>table]:min-w-225">
      <template #header>
        <SFTableRow>
          <SFTableHeader class="w-14">
            <div class="flex justify-center">
              <SFCheckbox :model-value="selection === 'all'" :indeterminate="selection === 'some'" :aria-label="localize('select_all')" @update:model-value="selectAll" />
            </div>
          </SFTableHeader>
          <SFTableHeader class="w-55">{{ localize('date') }}</SFTableHeader>
          <SFTableHeader align="right" class="w-28">{{ localize('players') }}</SFTableHeader>
          <SFTableHeader align="right" class="w-28">{{ localize('guilds') }}</SFTableHeader>
          <SFTableHeader class="pl-10!">{{ localize('servers') }}</SFTableHeader>
          <SFTableHeader class="w-65">{{ localize('tags') }}</SFTableHeader>
        </SFTableRow>
      </template>
      <ScanRow v-for="scan in visibleItems" :key="scan.timestamp" :scan="scan" :selected="selected.has(scan.timestamp)" @open="emit('open', scan.timestamp)" @mark="markScan(scan, $event)" />
    </SFTable>
    <div ref="sentinel-ref" />
    <div v-if="dragging" class="pointer-events-none fixed inset-x-0 top-[50px] bottom-0 z-30 bg-page/70 p-4.5">
      <div class="flex h-full flex-col items-center justify-center rounded-md border-2 border-dashed border-accent">
        <SFIcon name="file-import" class="text-4xl text-accent" />
        <span class="mt-2 text-2xl font-bold tracking-wide text-white uppercase">{{ localize('drop') }}</span>
      </div>
    </div>
    <Teleport to="body">
      <SFDropdownMenu v-if="addOpen && addPosition" :items="addItems" :anchor="addPosition" :width="230" float="left" position="bottom" @close="closeAdd" />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onDeactivated, onScopeDispose, ref, shallowRef, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTable from '@library/SFTable.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { type DropdownItem } from '@utils/components'
import { useDialog, useFilePicker } from '@utils/dialogs'
import { useDropdown } from '@utils/interactions'
import { useLoader } from '@utils/loader'
import { useLocalize } from '@utils/localization'
import { useErrorToast } from '@utils/toasts'
import { getErrorMessage, useSubmit } from '@utils/utils'
import { Logger } from '~/core/logger'
import { DatabaseManager } from '~/data/database-manager'
import EndpointDialog from '~/endpoint/EndpointDialog.vue'
import FilterInput from '~/pages/stats/components/FilterInput.vue'
import { useIncrementalList } from '~/pages/stats/stats'
import ListHeader from '~/pages/tables/components/ListHeader.vue'
import ScanRow from '~/pages/tables/components/ScanRow.vue'
import { countItems, createScanQueryLanguage, createScanQueryTarget, createScans, deleteEntries, exportEntries, getScanEntities, runWithLoader, tagEntries, type Scan } from '~/pages/tables/scans'
import { matchesQuery, parseQuery } from '~/script/query'

defineOptions({
  name: 'ScansView'
})

const props = defineProps<{
  /**
   * Search the list starts with
   */
  search?: string
}>()

const emit = defineEmits<{
  /**
   * Scans were added, changed or removed
   */
  change: []
  /**
   * A scan was clicked
   */
  open: [timestamp: number]
}>()

const localize = useLocalize('tables.scans')
const loader = useLoader()

const language = createScanQueryLanguage()

const scans = shallowRef(createScans())

const filter = ref(props.search ?? '')
const parsed = shallowRef(parseQuery(filter.value, language))

const selected = shallowRef(new Set<number>())
const dragging = ref(false)

const phoneQuery = window.matchMedia('(width < 48rem)')

const isPhone = ref(phoneQuery.matches)

let lastMarked: number | null = null
let dragDepth = 0

const addButton = useTemplateRef('add-ref')

const {
  open: addOpen,
  position: addPosition,
  toggle: toggleAdd,
  close: closeAdd
} = useDropdown(
  () => addButton.value?.$el as HTMLElement | undefined,
  () => addButton.value?.$el as HTMLElement | undefined
)

const shownScans = computed(() => scans.value.filter((scan) => matchesQuery(parsed.value.root, createScanQueryTarget(scan))))

const { visibleItems } = useIncrementalList(shownScans, 25, useTemplateRef('sentinel-ref'))

const selection = computed(() => {
  const count = shownScans.value.filter((scan) => selected.value.has(scan.timestamp)).length
  if (count === 0) return 'none'

  return count === shownScans.value.length ? 'all' : 'some'
})

const countText = computed(() =>
  parsed.value.root
    ? localize('found', {
        shown: shownScans.value.length,
        total: scans.value.length
      })
    : countItems('scan', scans.value.length)
)

const addItems = computed((): DropdownItem[] => [
  {
    label: localize('add_game'),
    image: 'desktop',
    action: importGame
  },
  {
    label: localize('add_file'),
    image: 'file-import',
    action: pickFiles
  }
])

const { submit: importFiles, isSubmitting: isImporting } = useSubmit(async (files: File[]) => {
  loader.start({
    progress: true
  })

  let done = 0

  try {
    await DatabaseManager.importCollection(
      files,
      async (file) => {
        loader.progress(++done / files.length)

        return {
          text: await file.text(),
          timestamp: file.lastModified
        }
      },
      (error) => {
        useErrorToast(localize.global('database.import_error'), getErrorMessage(error))
        Logger.error(error, 'Error occured while trying to import a file!')
      }
    )
  } finally {
    loader.stop()
  }

  reload()
})

const { submit: mergeSelected, isSubmitting: isMerging } = useSubmit(async function () {
  await runWithLoader(() => DatabaseManager.merge(Array.from(selected.value)))

  reload()
})

const { submit: deleteSelected, isSubmitting: isDeleting } = useSubmit(async function () {
  if (await deleteEntries(Array.from(selected.value), [])) {
    reload()
  }
})

phoneQuery.addEventListener('change', updatePhone)

onScopeDispose(() => phoneQuery.removeEventListener('change', updatePhone))

onActivated(() => {
  scans.value = createScans()

  const timestamps = new Set(scans.value.map((scan) => scan.timestamp))

  selected.value = new Set(Array.from(selected.value).filter((timestamp) => timestamps.has(timestamp)))

  window.addEventListener('dragenter', enterDrag)
  window.addEventListener('dragover', holdDrag)
  window.addEventListener('dragleave', leaveDrag)
  window.addEventListener('drop', dropFiles)
})

onDeactivated(stopDropping)
onBeforeUnmount(stopDropping)

function updatePhone(event: MediaQueryListEvent) {
  isPhone.value = event.matches
}

function stopDropping() {
  window.removeEventListener('dragenter', enterDrag)
  window.removeEventListener('dragover', holdDrag)
  window.removeEventListener('dragleave', leaveDrag)
  window.removeEventListener('drop', dropFiles)
}

function reload() {
  scans.value = createScans()

  clearSelection()

  emit('change')
}

function applyFilter() {
  parsed.value = parseQuery(filter.value, language)
}

function clearSelection() {
  selected.value = new Set()

  lastMarked = null
}

function selectAll() {
  const timestamps = new Set(selected.value)
  const select = selection.value !== 'all'

  for (const scan of shownScans.value) {
    if (select) {
      timestamps.add(scan.timestamp)
    } else {
      timestamps.delete(scan.timestamp)
    }
  }

  selected.value = timestamps
}

function markScan(scan: Scan, range: boolean) {
  const shown = shownScans.value.map((item) => item.timestamp)
  const timestamps = new Set(selected.value)
  const select = !timestamps.has(scan.timestamp)

  const start = range && lastMarked !== null ? shown.indexOf(lastMarked) : -1
  const end = shown.indexOf(scan.timestamp)
  const changed = start < 0 ? [scan.timestamp] : shown.slice(Math.min(start, end), Math.max(start, end) + 1)

  for (const timestamp of changed) {
    if (select) {
      timestamps.add(timestamp)
    } else {
      timestamps.delete(timestamp)
    }
  }

  lastMarked = scan.timestamp
  selected.value = timestamps
}

function tagSelected() {
  tagEntries(Array.from(selected.value), [], reload)
}

function exportSelected() {
  const timestamps = selected.value

  exportEntries(scans.value.filter((scan) => timestamps.has(scan.timestamp)).flatMap(getScanEntities), false)
}

function importGame() {
  useDialog(
    EndpointDialog,
    {
      allowTemporary: false
    },
    {
      callback: (imported) => {
        if (imported) reload()
      }
    }
  )
}

function pickFiles() {
  useFilePicker({
    accept: '.har,.json',
    multiple: true,
    callback: (files) => void importFiles(files)
  })
}

function hasFiles(event: DragEvent) {
  return event.dataTransfer?.types.includes('Files') ?? false
}

function enterDrag(event: DragEvent) {
  if (!hasFiles(event)) return

  dragDepth++
  dragging.value = true
}

function holdDrag(event: DragEvent) {
  if (hasFiles(event)) {
    event.preventDefault()
  }
}

function leaveDrag(event: DragEvent) {
  if (!hasFiles(event)) return

  dragDepth = Math.max(0, dragDepth - 1)
  dragging.value = dragDepth > 0
}

function dropFiles(event: DragEvent) {
  if (!hasFiles(event)) return

  event.preventDefault()

  dragDepth = 0
  dragging.value = false

  const files = Array.from(event.dataTransfer?.files ?? [])

  if (files.length > 0) {
    void importFiles(files)
  }
}
</script>
