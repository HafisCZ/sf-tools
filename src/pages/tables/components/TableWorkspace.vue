<template>
  <div>
    <div class="sticky top-[50px] z-10 -mx-4 -mt-7 bg-page bg-cover px-4 py-7 shadow-[inset_0_-1px_0_var(--color-line)]" :style="{ backgroundImage: HEADER_IMAGE, backgroundPosition: '50% 40%' }">
      <slot />
      <TablePicker :workspace="workspace" :identifier="props.identifier" class="mt-3 px-6" :style="{ maxWidth: '1600px', marginInline: 'auto' }" />
    </div>
    <TablePanel :workspace="workspace" :data="props.data" :query="props.query" @open="emit('open', $event)" />
  </div>
</template>

<script setup lang="ts">
import TablePanel from '~/pages/tables/components/TablePanel.vue'
import TablePicker from '~/pages/tables/components/TablePicker.vue'
import { useTableWorkspace } from '~/pages/tables/table-workspace'
import { type TableArray, type TableEntry } from '~/script/table'
import type { TableType } from '~/xun/configuration/types'
import { type TableQuery } from '~/xun/renderer/renderer'

defineOptions({
  name: 'TableWorkspace'
})

const props = defineProps<{
  /**
   * Page the tables are for
   */
  type: TableType
  /**
   * Guild or player the page shows, its own default table opens first
   */
  identifier?: string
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
}>()

defineSlots<{
  /**
   * Row above the table picker, stays in place with it while the page scrolls
   */
  default?: () => unknown
}>()

const HEADER_IMAGE = 'linear-gradient(0deg, var(--color-page) 0%, transparent 70%), linear-gradient(90deg, var(--color-page) 10%, color-mix(in srgb, var(--color-page) 75%, transparent) 55%, color-mix(in srgb, var(--color-page) 60%, transparent)), url(res/backgrounds/request.webp)'

const tableModel = defineModel<string | null>('table', { required: true })

const workspace = useTableWorkspace(
  () => props.type,
  () => props.identifier,
  tableModel
)
</script>
