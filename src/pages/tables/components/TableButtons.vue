<template>
  <div v-if="table && !workspace.editing.value" class="flex items-center gap-1">
    <SFTooltip :content="localize.global('general.copy_image')">
      <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('general.copy_image')" :disabled="props.disabled || (isCopyingImage && 'loading')" @click="copyImage">
        <SFIcon name="file-image" badge="copy-solid" />
      </SFButton>
    </SFTooltip>
    <SFTooltip :content="localize.global('general.save_image')">
      <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize.global('general.save_image')" :disabled="props.disabled || (isSavingImage && 'loading')" @click="saveImage">
        <SFIcon name="file-image" badge="arrow-down" />
      </SFButton>
    </SFTooltip>
    <span class="mx-1.5 h-5 w-px bg-line" />
    <SFTooltip :content="localize('edit_table')">
      <SFButton variant="ghost" icon class="min-h-9.5 min-w-9.5" :aria-label="localize('edit_table')" :disabled="props.disabled" @click="workspace.edit(table)">
        <SFIcon name="pen-to-square" />
      </SFButton>
    </SFTooltip>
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
import type { TableWorkspace } from '~/pages/tables/table-workspace'

defineOptions({
  name: 'TableButtons'
})

const props = defineProps<{
  /**
   * The tables of the page, the buttons act on the open one
   */
  workspace: TableWorkspace
  /**
   * Shows the buttons but does not let them be used
   */
  disabled?: boolean
}>()

const localize = useLocalize('tables')

const workspace = props.workspace

const table = computed(() => workspace.table.value)

const { submit: saveImage, isSubmitting: isSavingImage } = useSubmit(async () => {
  const view = workspace.view.value
  if (!view) return

  Exporter.download(`table_${Date.now()}.png`, await view.toImage())
})

const { submit: copyImage, isSubmitting: isCopyingImage } = useSubmit(async () => {
  const view = workspace.view.value
  if (!view) return

  await navigator.clipboard.write([new ClipboardItem({ 'image/png': view.toImage() })])

  useSuccessToast(localize.global('general.copy'), localize.global('general.image_copied'))
})
</script>
