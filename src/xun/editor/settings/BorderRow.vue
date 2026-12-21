<template>
  <SettingsRow :label="props.label" :changed="line !== null" @reset="update(null)">
    <SFSelect v-model="width" class="w-30 shrink-0 grow-0!" size="sm" :options="widthOptions" :aria-label="props.label" />
    <SFColor v-model="color" size="sm" fallback="#ffffff" :aria-label="localize('border_color', { name: props.label })" />
  </SettingsRow>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFColor from '@library/SFColor.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import type { TableBorders, TableEdge, TableLine, TableLineWidth } from '~/xun/configuration/types'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'

defineOptions({
  name: 'BorderRow'
})

const props = defineProps<{
  /**
   * Which border this is
   */
  edge: TableEdge
  /**
   * Name of the border, like Left or Rows
   */
  label: string
}>()

const borders = defineModel<TableBorders>({ required: true })

const localize = useLocalize('tables')

const DEFAULT = ':default'

const widthOptions = computed((): SelectOption[] => [
  { value: DEFAULT, label: localize.global('general.default') },
  { value: 'none', label: localize.global('general.none') },
  { value: 'thin', label: localize('thin') },
  { value: 'thick', label: localize('thick') }
])

const line = computed(() => borders.value[props.edge])

const width = computed({
  get: () => line.value?.width ?? DEFAULT,
  set: (value: string) => {
    update(
      value === DEFAULT
        ? null
        : {
            width: value as TableLineWidth,
            color: line.value?.color ?? '#ffffff'
          }
    )
  }
})

const color = computed({
  get: () => line.value?.color ?? null,
  set: (value: string | null) => {
    update({
      width: line.value?.width ?? 'thin',
      color: value ?? '#ffffff'
    })
  }
})

function update(value: TableLine | null) {
  borders.value = {
    ...borders.value,
    [props.edge]: value
  }
}
</script>
