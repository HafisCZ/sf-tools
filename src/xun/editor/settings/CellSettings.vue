<template>
  <div class="grid grid-cols-2 bg-page">
    <SFButton variant="ghost" class="h-11! min-h-0! rounded-none! border-0! border-r! border-line! text-sm!" :class="part === 'cells' ? 'bg-surface! text-white!' : 'border-b! text-muted!'" :aria-current="part === 'cells'" @click="part = 'cells'">
      {{ localize.global('general.default') }}
    </SFButton>
    <div class="relative isolate flex h-11 items-center justify-center gap-2.5" :class="part === 'empty' ? 'bg-surface' : 'border-b border-line'">
      <SFButton
        variant="ghost"
        class="static! min-h-0! rounded-none! border-0! p-0! text-sm! after:absolute after:inset-0 after:-z-10 enabled:hover:bg-transparent!"
        :class="part === 'empty' ? 'text-white!' : 'text-muted! enabled:hover:after:bg-surface-hover'"
        :disabled="!emptyShown"
        :aria-current="part === 'empty'"
        @click="part = 'empty'"
      >
        {{ localize.global('grid_editor.empty') }}
      </SFButton>
      <SFSwitch v-model="emptyShown" class="relative" :label="localize('empty_cells_shown')" />
    </div>
  </div>
  <CellPartSettings :key="part" v-model="column" :part="part" :settings="props.settings" :editor="props.editor" />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFSwitch from '@library/SFSwitch.vue'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import type { TableCellPart, TableColumn, TableSettings } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import CellPartSettings from '~/xun/editor/settings/CellPartSettings.vue'

defineOptions({
  name: 'CellSettings'
})

const props = defineProps<{
  /**
   * Settings of the table, the cells fall back to them
   */
  settings: TableSettings
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const column = defineModel<TableColumn>({ required: true })

const localize = useLocalize('tables')

const empty = useModelField(column, 'empty')
const emptyShown = useModelField(empty, 'shown')

const part = ref<TableCellPart>('cells')

watch(emptyShown, (shown) => {
  if (!shown) {
    part.value = 'cells'
  }
})
</script>
