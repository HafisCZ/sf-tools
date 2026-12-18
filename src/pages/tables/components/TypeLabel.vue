<template>
  <span class="flex items-center gap-2 whitespace-nowrap">
    <span class="flex w-4 shrink-0 justify-center text-base">
      <SFIcon :name="TYPE_ICONS[props.type]" />
    </span>
    {{ localize(`types.${props.type}`) }}
  </span>
</template>

<script setup lang="ts">
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import { TYPE_ICONS } from '~/pages/tables/utils'
import type { TableType } from '~/xun/configuration/types'

defineOptions({
  name: 'TypeLabel'
})

const props = defineProps<{
  /**
   * Page whose icon and name are shown
   */
  type: TableType
}>()

const localize = useLocalize('tables')
</script>
