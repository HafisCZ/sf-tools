<template>
  <SettingsRow :label="localize('wrap')">
    <SFSelect v-model="wrap" size="sm" :options="options" :aria-label="localize('wrap')" />
  </SettingsRow>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import type { TableWrap } from '~/xun/configuration/types'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'

defineOptions({
  name: 'WrapRow'
})

const wrap = defineModel<TableWrap>({ required: true })

const localize = useLocalize('tables')

const options = computed((): SelectOption<TableWrap>[] => [
  { value: 'grow', label: localize('widths_grow') },
  { value: 'wrap', label: localize('wrap_wrap') },
  { value: 'cut', label: localize('wrap_cut') }
])
</script>
