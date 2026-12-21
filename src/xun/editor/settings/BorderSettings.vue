<template>
  <BorderRow v-for="edge in props.edges" :key="edge" v-model="borders" :edge="edge" :label="localize(`edge_${edge}`)" />
</template>

<script setup lang="ts">
import { useLocalize } from '@utils/localization'
import type { TableBorders, TableEdge } from '~/xun/configuration/types'
import BorderRow from '~/xun/editor/settings/BorderRow.vue'

defineOptions({
  name: 'BorderSettings'
})

const props = defineProps<{
  /**
   * Borders offered, in this order
   */
  edges: TableEdge[]
}>()

const borders = defineModel<TableBorders>({ required: true })

const localize = useLocalize('tables')
</script>
