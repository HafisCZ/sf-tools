<template>
  <div class="flex items-center gap-1">
    <TableDropdown :tables="workspace.tables.value" :active="table" :identifier="props.identifier" class="max-w-160 min-w-0 flex-1" @select="workspace.select" @create="workspace.askCreate" @action="workspace.runAction" />
    <SFTooltip v-if="table && !workspace.editing.value" :content="localize('edit_table')">
      <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('edit_table')" @click="workspace.edit(table)">
        <SFIcon name="pen-to-square" />
      </SFButton>
    </SFTooltip>
    <template v-if="table && !workspace.editing.value">
      <SFTooltip :content="localize('copy_image')">
        <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('copy_image')" :disabled="isCopying && 'loading'" @click="copy">
          <SFIcon name="file-image" badge="copy-solid" />
        </SFButton>
      </SFTooltip>
      <SFTooltip :content="localize('save_image')">
        <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('save_image')" :disabled="isSaving && 'loading'" @click="save">
          <SFIcon name="file-image" badge="arrow-down" />
        </SFButton>
      </SFTooltip>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { useLocalize } from '@utils/localization'
import { useSuccessToast } from '@utils/toasts'
import { useSubmit } from '@utils/utils'
import { Exporter } from '~/core/exporter'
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

const { submit: save, isSubmitting: isSaving } = useSubmit(async () => {
  const view = workspace.view.value
  if (!view) return

  Exporter.download(`table_${Date.now()}.png`, await view.toImage())
})

const { submit: copy, isSubmitting: isCopying } = useSubmit(async () => {
  const view = workspace.view.value
  if (!view) return

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': view.toImage() })])

  useSuccessToast(localize('copy_image_toast.title'), localize('copy_image_toast.message'))
})
</script>
