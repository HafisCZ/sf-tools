<template>
  <div>
    <button
      ref="trigger-ref"
      type="button"
      class="flex h-9.5 w-full cursor-pointer items-center gap-2.5 rounded-md border border-line bg-surface px-3 text-left leading-5 outline-none focus-visible:border-accent disabled:cursor-not-allowed disabled:opacity-50"
      aria-haspopup="menu"
      :aria-expanded="open"
      :disabled="props.disabled"
      @click="toggle"
    >
      <span v-if="props.active" class="truncate font-bold text-white" :class="{ 'max-w-3/5 shrink-0': props.active.configuration.description }">{{ props.active.configuration.name }}</span>
      <span class="min-w-0 flex-1 truncate text-muted">{{ props.active ? props.active.configuration.description : localize('no_table') }}</span>
      <SFIcon name="chevron-down" class="text-muted" :class="{ 'rotate-180': open }" />
    </button>
    <Teleport to="body">
      <SFDropdownMenu v-if="open && position" class="bg-surface! p-0!" :anchor="position" :width="1200" :max-height="714" float="right" position="bottom" @close="closePanel">
        <div class="sticky top-0 z-10 flex items-center justify-between gap-4 bg-surface px-5 py-4">
          <div class="relative w-94">
            <SFIcon name="magnifying-glass" class="pointer-events-none absolute top-3 left-3 text-faint" />
            <SFInput v-model="search" class="pl-9!" :aria-label="localize('search_tables')" :placeholder="localize('search_tables')" />
          </div>
          <SFButton @click="create">
            <SFIcon name="plus" />
            {{ localize('new_table') }}
          </SFButton>
        </div>
        <div v-if="groups.length > 0" class="flex flex-col gap-5 px-5 pb-5">
          <div v-for="group in groups" :key="group.title" class="flex flex-col gap-2">
            <SFParagraph v-if="pinnedTables.length > 0" type="muted" size="sm" class="font-bold">{{ group.title }}</SFParagraph>
            <div class="grid grid-cols-3 gap-4">
              <TableCard v-for="table in group.tables" :key="table.id" :table="table" :identifier="props.identifier" :active="table.id === props.active?.id" compact @open="select(table.id)" @menu="menuOpen = $event" @action="pickAction(table, $event)" />
            </div>
          </div>
        </div>
      </SFDropdownMenu>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFParagraph from '@library/SFParagraph.vue'
import { useDropdown } from '@utils/interactions'
import { useLocalize } from '@utils/localization'
import TableCard from '~/pages/tables/components/TableCard.vue'
import type { SavedTable } from '~/pages/tables/table-store'
import { searchTables, type TableAction } from '~/pages/tables/utils'

type TableGroup = {
  title: string
  tables: SavedTable[]
}

defineOptions({
  name: 'TableDropdown'
})

const props = defineProps<{
  /**
   * Tables to pick from, in their order
   */
  tables: SavedTable[]
  /**
   * The open table
   */
  active?: SavedTable
  /**
   * Guild or player the tables are shown for, lets a table become its own default
   */
  identifier?: string
  /**
   * Shows the open table but does not let another one be picked
   */
  disabled?: boolean
}>()

const emit = defineEmits<{
  /**
   * A table was picked
   */
  select: [id: string]
  /**
   * A new table was asked for
   */
  create: []
  /**
   * An action was picked for a table
   */
  action: [table: SavedTable, action: TableAction]
}>()

const localize = useLocalize('tables')

const triggerElement = useTemplateRef('trigger-ref')

const { open, position, toggle, close } = useDropdown(triggerElement, triggerElement)

const search = ref('')
const menuOpen = ref(false)

const shownTables = computed(() => searchTables(props.tables, search.value))

const pinnedTables = computed(() => shownTables.value.filter((table) => table.pinned))

const groups = computed(() => {
  const all: TableGroup[] = [
    { title: localize('pinned'), tables: pinnedTables.value },
    { title: localize('other_tables'), tables: shownTables.value.filter((table) => !table.pinned) }
  ]

  return all.filter((group) => group.tables.length > 0)
})

watch(open, () => {
  search.value = ''
})

function closePanel() {
  if (!menuOpen.value) {
    close()
  }
}

function select(id: string) {
  close()
  emit('select', id)
}

function create() {
  close()
  emit('create')
}

async function pickAction(table: SavedTable, action: TableAction) {
  if (action === 'edit' || action === 'duplicate' || action === 'delete') {
    await nextTick()

    close()
  }

  emit('action', table, action)
}
</script>
