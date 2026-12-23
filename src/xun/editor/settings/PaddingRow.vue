<template>
  <SettingsRow :label="localize('padding')" :changed="!props.base && Object.values(padding).some((side) => side !== null)" @reset="padding = createSides()">
    <div class="grid grid-cols-4 gap-1.5">
      <NumberInput v-for="side in sides" :key="side.key" v-model="side.model.value" :icon="side.icon" :label="localize(side.name)" :placeholder="String(getFirstSet(props.parents.map((parent) => parent[side.key])) ?? localize.global('editor.auto'))" suffix="" />
    </div>
  </SettingsRow>
</template>

<script setup lang="ts">
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createSides } from '~/xun/configuration/defaults'
import type { TableSides } from '~/xun/configuration/types'
import NumberInput from '~/xun/editor/inputs/NumberInput.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import { getFirstSet } from '~/xun/editor/styles'

defineOptions({
  name: 'PaddingRow'
})

const props = defineProps<{
  /**
   * Paddings used where nothing is set here, from the closest one to the table
   */
  parents: TableSides[]
  /**
   * The base padding, which has nothing to go back to
   */
  base?: boolean
}>()

const padding = defineModel<TableSides>({ required: true })

const localize = useLocalize('tables')

const PADDING_SIDES = [
  {
    key: 'top',
    icon: 'arrow-up',
    name: 'padding_top'
  },
  {
    key: 'right',
    icon: 'arrow-right',
    name: 'padding_right'
  },
  {
    key: 'bottom',
    icon: 'arrow-down',
    name: 'padding_bottom'
  },
  {
    key: 'left',
    icon: 'arrow-left',
    name: 'padding_left'
  }
] as const

const sides = PADDING_SIDES.map((side) => ({
  ...side,
  model: useModelField(padding, side.key)
}))
</script>
