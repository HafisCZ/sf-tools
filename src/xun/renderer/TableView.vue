<template>
  <div ref="page-ref" class="relative" :class="{ '[&_tr[data-row]>td]:cursor-default!': props.readonly }" @pointerdown="keepSelection" @click="handleClick" @contextmenu="handleMenu" @scroll.capture.passive="rememberScroll" />
</template>

<script setup lang="ts">
import { onActivated, onBeforeUnmount, onDeactivated, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { type Rectangle } from '@utils/position'
import { type TableArray, type TableEntry } from '~/script/table'
import type { TableConfiguration } from '~/xun/configuration/types'
import { PageRenderer } from '~/xun/renderer/page'
import { type TableQuery } from '~/xun/renderer/renderer'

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

const pageElement = useTemplateRef('page-ref')

const renderer = shallowRef<PageRenderer>()

watch([() => props.configuration, () => props.data, () => props.query], ([configuration, data, query], [previous]) => {
  if (configuration !== previous) {
    renderer.value?.setConfiguration(configuration)
  }

  renderer.value?.setData(data)
  renderer.value?.setQuery(query ?? null)
  renderer.value?.render()
})

onMounted(() => {
  const instance = new PageRenderer(pageElement.value as HTMLElement, props.configuration, false)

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

  renderer.value?.tableRenderer.host.scrollTo(scrollLeft, scrollTop)
})

function rememberScroll(event: Event) {
  const element = renderer.value?.tableRenderer.host

  if (element && event.target === element && isShown) {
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

  return cell && cell.closest('table') === renderer.value?.tableRenderer.tableElement ? cell : undefined
}

function getEntry(cell: HTMLTableCellElement) {
  const row = (cell.parentElement as HTMLTableRowElement).dataset.row

  return row === undefined ? undefined : renderer.value?.tableRenderer.rows[Number(row)]
}

function isSelectingText() {
  const selection = window.getSelection()

  return !!selection && !selection.isCollapsed && !!renderer.value?.tableRenderer.tableElement.contains(selection.anchorNode)
}

function keepSelection(event: PointerEvent) {
  const cell = getCell(event)

  if (event.button === 0 && cell && (cell.parentElement as HTMLTableRowElement).rowIndex <= 1) {
    event.preventDefault()
  }
}

function handleClick(event: MouseEvent) {
  const cell = getCell(event)
  const table = renderer.value?.tableRenderer
  if (!cell || !table) return

  if ((cell.parentElement as HTMLTableRowElement).rowIndex > 1) {
    const entry = getEntry(cell)

    if (entry && !props.readonly && !isSelectingText()) {
      emit('open', entry)
    }

    return
  }

  const key = table.getSortKey(cell)

  if (key) {
    table.toggleSort(key, event.ctrlKey)
    renderer.value?.render()
  }
}

function handleMenu(event: MouseEvent) {
  const cell = getCell(event)
  const table = renderer.value?.tableRenderer
  if (!cell || !table) return

  if ((cell.parentElement as HTMLTableRowElement).rowIndex > 1) {
    const entry = getEntry(cell)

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

  const key = table.getSortKey(cell)

  if (event.ctrlKey) {
    table.clearSort()
  } else if (key) {
    table.removeSort(key)
  }

  renderer.value?.render()
}
</script>
