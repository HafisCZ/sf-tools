<template>
  <div ref="table-ref" class="relative mx-auto w-fit max-w-full overflow-x-auto pb-3" :class="{ '[&_tr:nth-child(n+3)>td]:cursor-default!': props.readonly }" @pointerdown="keepSelection" @click="handleClick" @contextmenu="handleMenu" @scroll.passive="rememberScroll" />
</template>

<script setup lang="ts">
import { onActivated, onBeforeUnmount, onDeactivated, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { type Rectangle } from '@utils/position'
import { type TableArray, type TableEntry } from '~/script/table'
import type { TableConfiguration } from '~/xun/configuration/types'
import { TableRenderer, type TableQuery } from '~/xun/renderer/renderer'

defineOptions({
  name: 'TableView'
})

const props = defineProps<{
  /**
   * What the table shows and how it looks
   */
  configuration: TableConfiguration
  /**
   * Rows of the table
   */
  data?: TableArray
  /**
   * Sort and row limit that replace the ones of the table
   */
  query?: TableQuery | null
  /**
   * Keeps the rows from being clicked
   */
  readonly?: boolean
}>()

const emit = defineEmits<{
  /**
   * A row was clicked
   */
  open: [entry: TableEntry]
  /**
   * A row was right-clicked, with the pointer position
   */
  menu: [entry: TableEntry, anchor: Rectangle]
}>()

const tableElement = useTemplateRef('table-ref')

const renderer = shallowRef<TableRenderer>()

watch([() => props.configuration, () => props.data, () => props.query], ([configuration, data, query], [previous]) => {
  if (configuration !== previous) {
    renderer.value?.setConfiguration(configuration)
  }

  renderer.value?.setData(data)
  renderer.value?.setQuery(query ?? null)
  renderer.value?.render()
})

onMounted(() => {
  const instance = new TableRenderer(tableElement.value as HTMLElement, props.configuration, false)

  instance.setData(props.data)
  instance.setQuery(props.query ?? null)
  instance.render()

  renderer.value = instance
})

onBeforeUnmount(() => {
  renderer.value?.destroy()
})

let scrollTop = 0
let scrollLeft = 0
let isShown = true

onDeactivated(() => {
  isShown = false
})

onActivated(() => {
  isShown = true

  tableElement.value?.scrollTo(scrollLeft, scrollTop)
})

function rememberScroll() {
  const element = tableElement.value

  if (element && isShown) {
    scrollTop = element.scrollTop
    scrollLeft = element.scrollLeft
  }
}

defineExpose({
  toImage
})

function toImage() {
  if (!renderer.value) throw new Error('The table is not drawn yet')

  return renderer.value.toImage()
}

function getCell(event: MouseEvent) {
  const cell = (event.target as HTMLElement).closest('td')

  return cell && cell.closest('table') === renderer.value?.table ? cell : undefined
}

function getRowIndex(cell: HTMLTableCellElement) {
  return (cell.parentElement as HTMLTableRowElement).rowIndex
}

function isSelectingText() {
  const selection = window.getSelection()

  return !!selection && !selection.isCollapsed && !!renderer.value?.table.contains(selection.anchorNode)
}

function keepSelection(event: PointerEvent) {
  const cell = getCell(event)

  if (event.button === 0 && cell && getRowIndex(cell) <= 1) {
    event.preventDefault()
  }
}

function handleClick(event: MouseEvent) {
  const cell = getCell(event)
  if (!cell || !renderer.value) return

  const rowIndex = getRowIndex(cell)

  if (rowIndex > 1) {
    const entry = renderer.value.rows[rowIndex - 2]

    if (entry && !props.readonly && !isSelectingText()) {
      emit('open', entry)
    }

    return
  }

  const key = renderer.value.getSortKey(cell)

  if (key) {
    renderer.value.toggleSort(key, event.ctrlKey)
    renderer.value.render()
  }
}

function handleMenu(event: MouseEvent) {
  const cell = getCell(event)
  if (!cell || !renderer.value) return

  const rowIndex = getRowIndex(cell)

  if (rowIndex > 1) {
    const entry = renderer.value.rows[rowIndex - 2]

    if (entry && !props.readonly && !isSelectingText()) {
      event.preventDefault()

      emit('menu', entry, {
        top: event.clientY,
        bottom: event.clientY,
        left: event.clientX,
        right: event.clientX
      })
    }

    return
  }

  event.preventDefault()

  const key = renderer.value.getSortKey(cell)

  if (event.ctrlKey) {
    renderer.value.clearSort()
  } else if (key) {
    renderer.value.removeSort(key)
  }

  renderer.value.render()
}
</script>
