<template>
  <div ref="list-ref" class="flex flex-col gap-3.5">
    <SortLevel
      v-for="(level, index) in levels"
      :key="level.id"
      data-sort-level
      :class="{ 'relative z-1': moving?.index === index }"
      :style="moving?.index === index ? { transform: `translateY(${moving.offset}px)` } : undefined"
      :level="level"
      :first="index === 0"
      :sections="props.sections"
      :editor="props.editor"
      @change="replace(index, $event)"
      @remove="levels = levels.filter((_, position) => position !== index)"
      @grab="startMove($event, index)"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import type { TableSection, TableSortLevel } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import SortLevel from '~/xun/editor/settings/SortLevel.vue'

type LevelMove = {
  index: number
  offset: number
}

defineOptions({
  name: 'SortLevels'
})

const props = defineProps<{
  /**
   * Sections of the table with their columns, what a level can sort by
   */
  sections: TableSection[]
  /**
   * The editor the levels are in
   */
  editor: TableEditorState
}>()

const levels = defineModel<TableSortLevel[]>({ required: true })

const listElement = useTemplateRef('list-ref')

const moving = ref<LevelMove | null>(null)

function replace(index: number, level: TableSortLevel) {
  levels.value = levels.value.map((entry, position) => (position === index ? level : entry))
}

function startMove(event: PointerEvent, index: number) {
  const rows = Array.from(listElement.value?.querySelectorAll<HTMLElement>(':scope > [data-sort-level]') ?? [])
  if (event.button !== 0 || rows.length < 2) return

  event.preventDefault()

  const middles = rows.map((row) => {
    const box = row.getBoundingClientRect()

    return (box.top + box.bottom) / 2
  })

  const follow = (moveEvent: PointerEvent) => {
    moving.value = {
      index,
      offset: moveEvent.clientY - event.clientY
    }
  }

  const drop = () => {
    document.removeEventListener('pointermove', follow)
    document.removeEventListener('pointerup', drop)
    document.removeEventListener('pointercancel', drop)

    const position = middles[index] + (moving.value?.offset ?? 0)
    const target = middles.filter((middle, other) => other !== index && middle < position).length

    moving.value = null

    if (target !== index) {
      const next = levels.value.filter((_, other) => other !== index)

      next.splice(target, 0, levels.value[index])

      levels.value = next
    }
  }

  document.addEventListener('pointermove', follow)
  document.addEventListener('pointerup', drop)
  document.addEventListener('pointercancel', drop)
}
</script>
