import { computed, ref, watch, type Ref } from 'vue'
import { useModelField } from '@utils/vue'
import { createSlotContent } from '~/xun/configuration/defaults'
import type { Grid, TableSlotContent } from '~/xun/configuration/types'

export function useSelectedGridSlot(layout: Ref<Grid<TableSlotContent>>) {
  const selected = ref(layout.value.slots[0].id)

  const slot = computed(() => layout.value.slots.find((candidate) => candidate.id === selected.value))

  const content = computed({
    get: () => slot.value?.content ?? createSlotContent(),
    set: (value: TableSlotContent) => {
      layout.value = {
        ...layout.value,
        slots: layout.value.slots.map((candidate) => (candidate.id === selected.value ? { ...candidate, content: value } : candidate))
      }
    }
  })

  const style = useModelField(content, 'style')

  watch(
    () => layout.value.slots.map((candidate) => candidate.id),
    (ids) => {
      if (!ids.includes(selected.value)) {
        selected.value = ids[0]
      }
    }
  )

  return {
    selected,
    slot,
    content,
    style
  }
}
