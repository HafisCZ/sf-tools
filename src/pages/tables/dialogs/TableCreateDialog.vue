<template>
  <SFDialog :title="localize('new_table')" size="sm">
    <form :id="formId" class="flex flex-col gap-4" @submit.prevent="submit">
      <SFInput ref="name-ref" v-model="name" :label="localize.global('stats.player.name')" required />
      <SFTextarea v-model="description" :label="localize.global('dialog.script_edit.description')" rows="3" />
      <SFSelect v-if="!props.type" ref="type-ref" v-model="type" :label="localize('table_for')" :options="typeOptions" :readonly="start === 'paste' && pasted !== null" required>
        <template #option="{ option }">
          <TypeLabel :type="option.value" />
        </template>
      </SFSelect>
      <SFSelect ref="start-ref" v-model="start" :label="localize('start_from')" :options="startOptions" required />
      <SFSelect v-if="start === 'starting'" ref="starting-ref" v-model="startingKey" :label="localize('table')" :options="startingOptions" required />
      <SFSelect v-else-if="start === 'existing'" ref="table-ref" v-model="tableId" :label="localize('table')" :options="tableOptions" search required />
      <SFTextarea v-else-if="start === 'paste'" ref="code-ref" v-model="code" class="font-mono text-[13px]" rows="7" spellcheck="false" :aria-label="localize('starts.paste')" :placeholder="localize('paste_placeholder')" :validator="validateType" validation-trigger="immediate" required />
    </form>

    <template #buttons>
      <SFButton block @click="emit('close')">
        {{ localize.global('dialog.shared.cancel') }}
      </SFButton>
      <SFButton type="submit" :form="formId" variant="primary" block class="uppercase" :disabled="isSubmitting ? 'loading' : !isValid">
        {{ localize('create') }}
      </SFButton>
    </template>
  </SFDialog>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDialog from '@library/SFDialog.vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import SFTextarea from '@library/SFTextarea.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { getErrorMessage, useSubmit } from '@utils/utils'
import { useComponentValidation, validationError } from '@utils/validations'
import TypeLabel from '~/pages/tables/components/TypeLabel.vue'
import { convertLegacyScript } from '~/pages/tables/legacy'
import { useTableStore } from '~/pages/tables/table-store'
import { readTableText, STARTING_TABLES, TABLE_TYPES } from '~/pages/tables/utils'
import { createConfiguration } from '~/xun/configuration/defaults'
import type { TableConfiguration, TableType } from '~/xun/configuration/types'

type TableStart = 'starting' | 'existing' | 'blank' | 'paste'

defineOptions({
  name: 'TableCreateDialog'
})

const props = defineProps<{
  /**
   * Page the new table is for, hides the choice of it
   */
  type?: TableType
}>()

const emit = defineEmits<{
  /**
   * The dialog closed, with the new table or nothing when cancelled
   */
  close: [configuration?: TableConfiguration]
}>()

const localize = useLocalize('tables')
const store = useTableStore()

const formId = useId()

const name = ref(localize('new_table'))
const description = ref('')
const type = ref<TableType>(props.type ?? 'guild')
const start = ref<TableStart>('starting')
const startingKey = ref(getFirstStartingKey())
const tableId = ref<string | null>(getFirstTableId())
const code = ref('')

const isValid = useComponentValidation(useTemplateRef('name-ref'), useTemplateRef('type-ref'), useTemplateRef('start-ref'), useTemplateRef('starting-ref'), useTemplateRef('table-ref'), useTemplateRef('code-ref'))

const typeOptions = computed((): SelectOption<TableType>[] => TABLE_TYPES.map((entry) => ({ value: entry, label: localize(`types.${entry}`) })))

const startOptions = computed((): SelectOption<TableStart>[] => [
  { value: 'starting', label: localize('starts.starting') },
  { value: 'existing', label: localize('starts.existing'), disabled: tableOptions.value.length === 0 },
  { value: 'blank', label: localize('starts.blank') },
  { value: 'paste', label: localize('starts.paste') }
])

const startingOptions = computed((): SelectOption[] => Object.entries(STARTING_TABLES[type.value]).map(([key, configuration]) => ({ value: key, label: configuration.name })))

const tableOptions = computed((): SelectOption<string | null>[] => store.getTables(type.value).map((table) => ({ value: table.id, label: table.configuration.name })))

const pasted = computed(() => {
  const text = code.value.trim()
  if (!text.startsWith('{')) return null

  try {
    return readTableText(text)
  } catch {
    return null
  }
})

const { submit, isSubmitting } = useSubmit(
  async function () {
    emit('close', {
      ...getStartConfiguration(),
      name: name.value.trim(),
      description: description.value.trim()
    })
  },
  function (error) {
    return { title: localize('paste_failed'), message: getErrorMessage(error) }
  }
)

watch(type, () => {
  startingKey.value = getFirstStartingKey()
  tableId.value = getFirstTableId()

  if (start.value === 'existing' && tableId.value === null) {
    start.value = 'starting'
  }
})

watch(pasted, (value) => {
  if (value && !props.type) {
    type.value = value.type
  }
})

function getFirstStartingKey() {
  return Object.keys(STARTING_TABLES[type.value])[0]
}

function getFirstTableId() {
  return store.getTables(type.value).at(0)?.id ?? null
}

function validateType() {
  const pastedType = pasted.value?.type

  return pastedType && pastedType !== type.value ? validationError(localize('paste_wrong_type', { type: localize(`types.${pastedType}`) })) : null
}

function getStartConfiguration(): TableConfiguration {
  switch (start.value) {
    case 'starting':
      return STARTING_TABLES[type.value][startingKey.value]
    case 'existing':
      return store.getTable(tableId.value ?? '')?.configuration ?? createConfiguration(type.value)
    case 'blank':
      return createConfiguration(type.value)
    case 'paste': {
      const text = code.value.trim()

      return text.startsWith('{') ? readTableText(text) : convertLegacyScript(text, type.value)
    }
  }
}
</script>
