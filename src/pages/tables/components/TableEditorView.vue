<template>
  <div>
    <div class="-mx-4 border-b border-line px-4 pb-7">
      <div class="flex items-center gap-1 px-6" :style="{ maxWidth: '1600px', marginInline: 'auto' }">
        <SFSelect v-model="source.identifier" :options="sourceOptions" :page-size="50" search class="min-w-0 flex-1">
          <template #value="{ option }">
            <span class="flex min-w-0 items-center gap-2 truncate">
              <span class="text-xs text-muted">{{ localize('preview_with') }}</span>
              <span class="truncate font-bold text-white">{{ option.label }}</span>
            </span>
          </template>
        </SFSelect>
        <ScanSelects v-if="timestampOptions.length > 0" v-model:timestamp="source.timestamp" v-model:reference="source.reference" :options="timestampOptions" @change="load" />
        <SFButton class="min-w-28" @click="previewing = !previewing">
          <SFIcon :name="previewing ? 'pen-to-square' : 'eye'" />
          {{ localize(previewing ? 'edit' : 'preview') }}
        </SFButton>
      </div>
    </div>
    <div class="-mx-4">
      <TableView v-if="previewing" :configuration="draft" :data="data" readonly />
      <TableEditor v-else v-model="draft" :data="data">
        <template #actions>
          <SFButton variant="ghost" @click="emit('close')">{{ localize('discard') }}</SFButton>
          <SFButton variant="primary" class="uppercase" :disabled="isSubmitting ? 'loading' : !changed || draft.name.trim() === ''" @click="save">{{ localize.global('dialog.shared.save') }}</SFButton>
        </template>
      </TableEditor>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFSelect from '@library/SFSelect.vue'
import { isSelectable, type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { isEqual, useSubmit } from '@utils/utils'
import ScanSelects from '~/pages/tables/components/ScanSelects.vue'
import { createEntries, EXAMPLE_IDENTIFIER, getIdentifierOptions, getTimestampOptions, loadExample, type TableSource } from '~/pages/tables/sources'
import { useTableStore, type SavedTable } from '~/pages/tables/table-store'
import { type TableArray } from '~/script/table'
import type { TableConfiguration } from '~/xun/configuration/types'
import TableEditor from '~/xun/editor/TableEditor.vue'
import TableView from '~/xun/renderer/TableView.vue'

defineOptions({
  name: 'TableEditorView'
})

const props = defineProps<{
  /**
   * Id of the edited table
   */
  id: string
}>()

const emit = defineEmits<{
  /**
   * The editor was left
   */
  close: []
}>()

const localize = useLocalize('tables')

const store = useTableStore()

const original = (store.getTable(props.id) as SavedTable).configuration
const type = original.type

const draft = shallowRef<TableConfiguration>(original)
const data = shallowRef<TableArray>()
const previewing = ref(false)

const source = reactive<TableSource>({
  identifier: EXAMPLE_IDENTIFIER,
  timestamp: 0,
  reference: 0
})

const sourceOptions = computed((): SelectOption[] => [{ value: EXAMPLE_IDENTIFIER, label: localize('example_data') }, ...((type === 'players' || type === 'guilds') && getTimestampOptions(type, '').length > 0 ? [{ value: '', label: localize('imported_scans') }] : []), ...getIdentifierOptions(type)])

const timestampOptions = computed(() => getTimestampOptions(type, source.identifier))

const changed = computed(() => !isEqual(draft.value, original))

const { submit: save, isSubmitting } = useSubmit(async function () {
  await store.save(props.id, {
    ...draft.value,
    name: draft.value.name.trim(),
    description: draft.value.description.trim()
  })

  emit('close')
})

watch(
  () => source.identifier,
  () => {
    source.timestamp = timestampOptions.value.find(isSelectable)?.value ?? 0
    source.reference = source.timestamp

    void load()
  },
  { immediate: true }
)

async function load() {
  if (source.identifier === EXAMPLE_IDENTIFIER) {
    await loadExample()
  }

  data.value = createEntries(type, source)
}
</script>
