<template>
  <SettingsRow v-if="columnTrack || rowTrack" :label="localize('size')">
    <div class="grid auto-cols-fr grid-flow-col gap-2">
      <template v-if="columnTrack">
        <SFSelect v-model="columnSize" class="min-w-0" size="sm" :options="columnOptions" :aria-label="localize('width')" />
        <NumberInput v-if="columnTrack.size === 'fixed'" v-model="columnPixels" icon="arrows-left-right" :min="1" :label="localize('width')" />
      </template>
      <NumberInput v-if="rowTrack" v-model="rowPixels" icon="arrows-up-down" :min="1" :label="localize('height')" :placeholder="localize('fit')" />
    </div>
  </SettingsRow>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { createTrack } from '~/xun/configuration/grid'
import type { Grid, GridAxis, GridTrack, GridTrackSize, TableSlotContent } from '~/xun/configuration/types'
import NumberInput from '~/xun/editor/inputs/NumberInput.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'

defineOptions({
  name: 'SlotSizeRow'
})

const props = defineProps<{
  /**
   * The slot whose column and row are sized, when it covers only one of each
   */
  slotId: number
}>()

const layout = defineModel<Grid<TableSlotContent>>({ required: true })

const localize = useLocalize('tables')

const slot = computed(() => layout.value.slots.find((candidate) => candidate.id === props.slotId))

const columnTrack = computed(() => (slot.value?.columns === 1 ? layout.value.columns[slot.value.column] : undefined))
const rowTrack = computed(() => (slot.value?.rows === 1 ? layout.value.rows[slot.value.row] : undefined))

const columnOptions = computed((): SelectOption<GridTrackSize>[] => [
  { value: 'fit', label: localize('fit'), image: 'arrows-left-right' },
  { value: 'fill', label: localize('fill'), image: 'arrows-left-right' },
  { value: 'fixed', label: localize('widths_fixed'), image: 'arrows-left-right' }
])

const FIXED_PIXELS = 40

const columnSize = computed({
  get: () => columnTrack.value?.size ?? 'fit',
  set: (value: GridTrackSize) => {
    setTrack('column', {
      size: value,
      pixels: value === 'fixed' ? (columnTrack.value?.pixels ?? FIXED_PIXELS) : null
    })
  }
})

const columnPixels = computed({
  get: () => columnTrack.value?.pixels ?? null,
  set: (value: number | null) => {
    setTrack('column', value === null ? createTrack() : { size: 'fixed', pixels: value })
  }
})

const rowPixels = computed({
  get: () => (rowTrack.value?.size === 'fixed' ? rowTrack.value.pixels : null),
  set: (value: number | null) => {
    setTrack('row', value === null ? createTrack() : { size: 'fixed', pixels: value })
  }
})

function setTrack(axis: GridAxis, track: GridTrack) {
  const current = slot.value
  if (!current) return

  const tracks = `${axis}s` as const

  layout.value = {
    ...layout.value,
    [tracks]: layout.value[tracks].map((entry, position) => (position === current[axis] ? track : entry))
  }
}
</script>
