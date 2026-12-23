<template>
  <div>
    <ListHeader image="/res/backgrounds/registration.webp">
      <div class="flex justify-between gap-6 max-md:gap-2">
        <div class="flex min-w-0 flex-1 flex-col gap-3">
          <FilterInput v-model="filter" :placeholder="isPhone ? localize('filter_short') : localize('filter')" :language="language" class="max-w-160" @change="applyFilter" />
          <div class="flex h-9.5 items-center gap-1">
            <SFTooltip :content="localize.global('general.tags')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('general.tags')" :disabled="selected.size === 0" @click="tagSelected">
                <SFIcon name="tags" />
              </SFButton>
            </SFTooltip>
            <SFTooltip :content="localize.global('general.export')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('general.export')" :disabled="selected.size === 0" @click="exportSelected">
                <SFIcon name="download" />
              </SFButton>
            </SFTooltip>
            <SFTooltip v-if="entryType" :content="localize.global('tables.link')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('tables.link')" :disabled="selectedLinkIds.length < 2" @click="linkSelected">
                <SFIcon name="link" />
              </SFButton>
            </SFTooltip>
            <SFTooltip v-else :content="localize('merge')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('merge')" :disabled="isMerging ? 'loading' : selected.size < 2" @click="mergeSelected">
                <SFIcon name="object-group" />
              </SFButton>
            </SFTooltip>
            <SFTooltip :content="localize.global('general.delete')">
              <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :class="{ 'text-danger!': selected.size > 0 }" :aria-label="localize.global('general.delete')" :disabled="isDeleting ? 'loading' : selected.size === 0" @click="deleteSelected">
                <SFIcon name="trash-can" />
              </SFButton>
            </SFTooltip>
            <template v-if="selected.size > 0">
              <span class="mx-1.5 h-5 w-px bg-line-strong" />
              <span class="font-bold whitespace-nowrap text-white">{{ localize('selected', { items: countItems(entryType ? 'entry' : 'scan', selected.size) }) }}</span>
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
      <template #footer>
        <SFTabs v-model="tab" :options="tabs" class="-ml-3 gap-3!" />
      </template>
    </ListHeader>
    <ScanEntriesTable v-if="entryType && entries.length > 0" :key="entryType" :type="entryType" :entries="shownEntries" :selected="selected" :selection="selection" @select="selectItem" @toggle-all="toggleAll" @menu="openMenu" />
    <ScansTable v-else-if="!entryType && scans.length > 0" :scans="shownScans" :selected="selected" :selection="selection" @select="selectItem" @toggle-all="toggleAll" />
    <div v-if="dragging" class="pointer-events-none fixed inset-x-0 top-[50px] bottom-0 z-30 bg-page/70 p-4.5">
      <div class="flex h-full flex-col items-center justify-center rounded-md border-2 border-dashed border-accent">
        <SFIcon name="file-import" class="text-4xl text-accent" />
        <span class="mt-2 text-2xl font-bold tracking-wide text-white uppercase">{{ localize('drop') }}</span>
      </div>
    </div>
    <EntityMenu ref="menu-ref" show-unlink @show-scans="emit('show-scans', $event)" @unlink="unlinkEntity" />
    <Teleport to="body">
      <SFDropdownMenu v-if="addOpen && addPosition" :items="addItems" :anchor="addPosition" :width="230" float="left" position="bottom" @close="closeAdd" />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onDeactivated, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTabs from '@library/SFTabs.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { type DropdownItem, type SelectOption } from '@utils/components'
import { useDialog, useFilePicker } from '@utils/dialogs'
import { useDropdown } from '@utils/interactions'
import { useLoader } from '@utils/loader'
import { useLocalize } from '@utils/localization'
import { useErrorToast } from '@utils/toasts'
import { getErrorMessage, unique, useSubmit } from '@utils/utils'
import { Logger } from '~/core/logger'
import { DatabaseManager } from '~/data/database-manager'
import { type RawEntity } from '~/data/types'
import EndpointDialog from '~/endpoint/EndpointDialog.vue'
import FilterInput from '~/pages/stats/components/FilterInput.vue'
import EntityMenu from '~/pages/tables/components/EntityMenu.vue'
import ListHeader from '~/pages/tables/components/ListHeader.vue'
import ScanEntriesTable from '~/pages/tables/components/ScanEntriesTable.vue'
import ScansTable from '~/pages/tables/components/ScansTable.vue'
import ScanLinkDialog from '~/pages/tables/dialogs/ScanLinkDialog.vue'
import { countItems, createEntryQueryTarget, createScanEntries, createScanQueryLanguage, createScanQueryTarget, createScans, deleteEntries, getScanEntities, openExportDialog, openTagDialog, runWithLoader, type ScanEntryType, type ScanSelection } from '~/pages/tables/scans'
import { matchesQuery, parseQuery } from '~/script/query'

type ScansTab = 'scans' | ScanEntryType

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
   * Show scans was picked in a row's menu, with the search that finds the guild or player
   */
  'show-scans': [search: string]
}>()

const tabModel = defineModel<string | null>('tab', { required: true })

const localize = useLocalize('tables.scans')
const loader = useLoader()

const menu = useTemplateRef('menu-ref')

const language = createScanQueryLanguage()

const tabs: SelectOption<ScansTab>[] = [
  {
    value: 'scans',
    label: localize.global('tables.views.scans')
  },
  {
    value: 'players',
    label: localize.global('general.players')
  },
  {
    value: 'guilds',
    label: localize.global('general.guilds')
  }
]

const scans = shallowRef(createScans())

const filter = ref(props.search ?? '')
const parsed = shallowRef(parseQuery(filter.value, language))

const selected = shallowRef(new Set<string>())
const dragging = ref(false)

const phoneQuery = window.matchMedia('(width < 48rem)')

const isPhone = ref(phoneQuery.matches)

let lastSelected: string | null = null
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

const tab = computed({
  get: (): ScansTab => (tabModel.value === 'players' || tabModel.value === 'guilds' ? tabModel.value : 'scans'),
  set: (value: ScansTab) => {
    tabModel.value = value === 'scans' ? null : value
  }
})

const entryType = computed(() => (tab.value === 'scans' ? null : tab.value))

const entries = computed(() => (entryType.value ? createScanEntries(scans.value, entryType.value) : []))

const shownScans = computed(() => scans.value.filter((scan) => matchesQuery(parsed.value.root, createScanQueryTarget(scan))))

const shownEntries = computed(() => entries.value.filter((entry) => matchesQuery(parsed.value.root, createEntryQueryTarget(entry))))

const shownKeys = computed(() => (entryType.value ? shownEntries.value.map((entry) => entry.key) : shownScans.value.map((scan) => String(scan.timestamp))))

const selectedLinkIds = computed(() => unique(entries.value.filter((entry) => selected.value.has(entry.key)).map((entry) => entry.linkId)))

const selection = computed((): ScanSelection => {
  const count = shownKeys.value.filter((key) => selected.value.has(key)).length
  if (count === 0) return 'none'

  return count === shownKeys.value.length ? 'all' : 'some'
})

const ITEM_NAMES: Record<ScansTab, 'scan' | 'player' | 'guild'> = {
  scans: 'scan',
  players: 'player',
  guilds: 'guild'
}

const countText = computed(() => {
  const name = ITEM_NAMES[tab.value]
  const total = entryType.value ? entries.value.length : scans.value.length

  return parsed.value.root
    ? localize('found', {
        shown: shownKeys.value.length,
        items: countItems(name, total)
      })
    : countItems(name, total)
})

const addItems = computed((): DropdownItem[] => [
  {
    label: localize.global('integration.game'),
    image: 'desktop',
    action: importGame
  },
  {
    label: localize.global('integration.import'),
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
  await runWithLoader(() => DatabaseManager.merge(getSelectedTimestamps()))

  reload()
})

const { submit: deleteSelected, isSubmitting: isDeleting } = useSubmit(async function () {
  const deleted = entryType.value ? await deleteEntries([], getSelectedEntities()) : await deleteEntries(getSelectedTimestamps(), [])

  if (deleted) {
    reload()
  }
})

phoneQuery.addEventListener('change', updatePhone)

onScopeDispose(() => phoneQuery.removeEventListener('change', updatePhone))

watch(tab, clearSelection)

onActivated(() => {
  scans.value = createScans()

  const keys = new Set(entryType.value ? entries.value.map((entry) => entry.key) : scans.value.map((scan) => String(scan.timestamp)))

  selected.value = new Set(Array.from(selected.value).filter((key) => keys.has(key)))

  window.addEventListener('dragenter', enterDrag)
  window.addEventListener('dragover', holdDrag)
  window.addEventListener('dragleave', leaveDrag)
  window.addEventListener('drop', dropFiles)
})

onDeactivated(removeDropListeners)
onBeforeUnmount(removeDropListeners)

function updatePhone(event: MediaQueryListEvent) {
  isPhone.value = event.matches
}

function removeDropListeners() {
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

  lastSelected = null
}

function toggleAll() {
  const keys = new Set(selected.value)
  const select = selection.value !== 'all'

  for (const key of shownKeys.value) {
    if (select) {
      keys.add(key)
    } else {
      keys.delete(key)
    }
  }

  selected.value = keys
}

function selectItem(key: string, range: boolean) {
  const shown = shownKeys.value
  const keys = new Set(selected.value)
  const select = !keys.has(key)

  const start = range && lastSelected !== null ? shown.indexOf(lastSelected) : -1
  const end = shown.indexOf(key)
  const changed = start < 0 ? [key] : shown.slice(Math.min(start, end), Math.max(start, end) + 1)

  for (const item of changed) {
    if (select) {
      keys.add(item)
    } else {
      keys.delete(item)
    }
  }

  lastSelected = key
  selected.value = keys
}

function getSelectedTimestamps() {
  return Array.from(selected.value, Number)
}

function getSelectedEntities() {
  return entries.value.filter((entry) => selected.value.has(entry.key)).map((entry) => entry.data)
}

function tagSelected() {
  if (entryType.value) {
    openTagDialog([], getSelectedEntities(), reload)
  } else {
    openTagDialog(getSelectedTimestamps(), [], reload)
  }
}

function exportSelected() {
  const items = countItems(entryType.value ? 'entry' : 'scan', selected.value.size)

  if (entryType.value) {
    openExportDialog(getSelectedEntities(), items, entryType.value === 'players')
  } else {
    openExportDialog(scans.value.filter((scan) => selected.value.has(String(scan.timestamp))).flatMap(getScanEntities), items, false)
  }
}

function linkSelected() {
  openLinkDialog(selectedLinkIds.value, 'link')
}

function unlinkEntity(linkId: string) {
  openLinkDialog([linkId], 'unlink')
}

function openLinkDialog(linkIds: string[], mode: 'link' | 'unlink') {
  useDialog(
    ScanLinkDialog,
    {
      linkIds,
      mode
    },
    {
      callback: (changed) => {
        if (changed) reload()
      }
    }
  )
}

function openMenu(entity: RawEntity, event: MouseEvent) {
  menu.value?.open(entity, {
    top: event.clientY,
    bottom: event.clientY,
    left: event.clientX,
    right: event.clientX
  })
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
