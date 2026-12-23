<template>
  <div class="grid grid-cols-[64px_14px_minmax(0,1fr)_auto_auto] items-center gap-2">
    <span class="text-muted">{{ localize(props.first ? 'sort_by' : 'then_by') }}</span>
    <span class="flex cursor-grab touch-none justify-center text-[11px] text-faint" :title="localize('move_level')" @pointerdown="emit('grab', $event)">
      <SFIcon name="grip-vertical" />
    </span>
    <SFSelect v-model="target" size="sm" search :options="targetOptions" :placeholder="localize('column_or_section')" :aria-label="localize(props.first ? 'sort_by' : 'then_by')" />
    <IconToggles :options="directionOptions" :value="props.level.descending ? 'descending' : 'ascending'" :aria-label="localize('direction')" @pick="update({ descending: $event === 'descending' })" />
    <SFButton variant="ghost" icon class="size-8.5! min-h-0!" :aria-label="localize('remove_level')" :title="localize('remove_level')" @click="emit('remove')">
      <SFIcon name="trash" />
    </SFButton>
    <div v-if="props.level.target === 'expression'" class="col-span-3 col-start-3 flex">
      <BlockExpressionField v-model="expression" :label="localize.global('stats.files.filters.expression')" :scope="ROW_SCOPE" :editor="props.editor" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import type { BlockExpression, TableSection, TableSortLevel, TableSortTarget } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { ROW_SCOPE } from '~/xun/editor/expression/workspace'
import IconToggles from '~/xun/editor/inputs/IconToggles.vue'

defineOptions({
  name: 'SortLevel'
})

const props = defineProps<{
  /**
   * The level shown
   */
  level: TableSortLevel
  /**
   * Whether it is the first level, the others say "Then by"
   */
  first?: boolean
  /**
   * Sections of the table with their columns, what the level can sort by
   */
  sections: TableSection[]
  /**
   * The editor the level is in
   */
  editor: TableEditorState
}>()

const emit = defineEmits<{
  /**
   * The level was changed, with the whole new level
   */
  change: [level: TableSortLevel]
  /**
   * The remove button was clicked
   */
  remove: []
  /**
   * The handle was pressed to move the level
   */
  grab: [event: PointerEvent]
}>()

const localize = useLocalize('tables')

const EXPRESSION = 'expression'

const sortableSections = computed(() => props.sections.filter((section) => section.sort.root !== null))

const targetOptions = computed((): SelectOption[] => [
  { value: EXPRESSION, label: localize.global('stats.files.filters.expression') },
  ...(sortableSections.value.length > 0 ? [{ type: 'header' as const, label: localize('sections') }] : []),
  ...sortableSections.value.map((section) => ({ value: `section:${section.id}`, label: section.name || localize('section') })),
  { type: 'header', label: localize('columns') },
  ...props.sections.flatMap((section) => section.columns.map((column) => ({ value: `column:${column.id}`, label: column.name.value || localize('column') })))
])

const directionOptions = computed(() => [
  { value: 'descending', label: localize('highest_first'), image: 'arrow-down-wide-short' as const },
  { value: 'ascending', label: localize('lowest_first'), image: 'arrow-up-short-wide' as const }
])

const target = computed({
  get: () => (props.level.target === 'expression' ? EXPRESSION : props.level.targetId === null ? null : `${props.level.target}:${props.level.targetId}`),
  set: (value: string | null) => {
    if (value === null) return

    if (value === EXPRESSION) {
      update({ target: 'expression', targetId: null })
      return
    }

    const parts = value.split(':')

    update({ target: parts[0] as TableSortTarget, targetId: Number(parts[1]) })
  }
})

const expression = computed({
  get: () => props.level.expression,
  set: (value: BlockExpression) => update({ expression: value })
})

function update(change: Partial<TableSortLevel>) {
  emit('change', {
    ...props.level,
    ...change
  })
}
</script>
