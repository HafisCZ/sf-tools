<template>
  <div class="flex gap-1" :class="{ 'opacity-50': props.disabled }">
    <SFSelect v-model="timestamp" :options="props.options" :readonly="props.disabled" class="w-56">
      <template #value="{ option }">
        <span class="flex min-w-0 items-center gap-2 truncate">
          <span class="text-xs text-muted">{{ localize('scan') }}</span>
          <span class="truncate font-bold text-white">{{ option.label }}</span>
        </span>
      </template>
    </SFSelect>
    <SFSelect v-model="reference" :options="referenceOptions" :readonly="props.disabled" class="w-60">
      <template #value="{ option }">
        <span class="flex min-w-0 items-center gap-2 truncate">
          <span class="text-xs text-muted">{{ localize('compare') }}</span>
          <span class="truncate font-bold text-white">{{ option.label }}</span>
        </span>
      </template>
    </SFSelect>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'

defineOptions({
  name: 'ScanSelects'
})

const props = defineProps<{
  /**
   * Selectable scans, newest first
   */
  options: SelectOption<number>[]
  /**
   * Shows the picked scans but does not let them be changed
   */
  disabled?: boolean
}>()

const emit = defineEmits<{
  /**
   * The scan or the compared scan was changed by the user
   */
  change: []
}>()

const timestampModel = defineModel<number>('timestamp', { required: true })
const referenceModel = defineModel<number>('reference', { required: true })

const localize = useLocalize('tables')

const referenceOptions = computed(() => props.options.filter((option) => !('value' in option) || option.value <= timestampModel.value))

const timestamp = computed({
  get: () => timestampModel.value,
  set: (value) => {
    timestampModel.value = value

    if (referenceModel.value > value) {
      referenceModel.value = value
    }

    emit('change')
  }
})

const reference = computed({
  get: () => referenceModel.value,
  set: (value) => {
    referenceModel.value = value

    emit('change')
  }
})
</script>
