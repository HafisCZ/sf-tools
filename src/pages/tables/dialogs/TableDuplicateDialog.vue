<template>
  <SFDialog :title="localize('duplicate_title', { name: props.configuration.name })" size="sm">
    <form :id="formId" class="flex flex-col gap-4" @submit.prevent="submit">
      <SFInput ref="name-ref" v-model="name" :label="localize.global('stats.player.name')" required />
      <SFTextarea v-model="description" :label="localize.global('dialog.script_edit.description')" rows="3" />
    </form>

    <template #buttons>
      <SFButton block @click="emit('close')">
        {{ localize.global('dialog.shared.cancel') }}
      </SFButton>
      <SFButton type="submit" :form="formId" variant="primary" block class="uppercase" :disabled="!isValid">
        {{ localize('duplicate') }}
      </SFButton>
    </template>
  </SFDialog>
</template>

<script setup lang="ts">
import { onMounted, ref, useId, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDialog from '@library/SFDialog.vue'
import SFInput from '@library/SFInput.vue'
import SFTextarea from '@library/SFTextarea.vue'
import { useLocalize } from '@utils/localization'
import { useComponentValidation } from '@utils/validations'
import type { TableConfiguration } from '~/xun/configuration/types'

defineOptions({
  name: 'TableDuplicateDialog'
})

const props = defineProps<{
  /**
   * The duplicated table
   */
  configuration: TableConfiguration
}>()

const emit = defineEmits<{
  /**
   * The dialog closed, with the copy or nothing when cancelled
   */
  close: [configuration?: TableConfiguration]
}>()

const localize = useLocalize('tables')

const formId = useId()

const nameField = useTemplateRef('name-ref')

const name = ref(localize('copy_name', { name: props.configuration.name }))
const description = ref(props.configuration.description)

const isValid = useComponentValidation(nameField)

onMounted(() => {
  const input = (nameField.value?.$el as HTMLElement | undefined)?.querySelector('input')

  input?.focus()
  input?.select()
})

function submit() {
  emit('close', {
    ...props.configuration,
    name: name.value.trim(),
    description: description.value.trim()
  })
}
</script>
