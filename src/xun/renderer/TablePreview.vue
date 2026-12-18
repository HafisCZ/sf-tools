<template>
  <div ref="root-ref" class="pointer-events-none relative overflow-hidden bg-dialog">
    <div v-if="visible" ref="content-ref" class="absolute top-0 left-0 w-max origin-top-left" :style="{ transform: `scale(${scale})` }">
      <TableView class="overflow-hidden! pb-0!" :configuration="previewConfiguration" :data="props.data" :query="query" />
    </div>
    <div class="absolute inset-0 bg-black/25 shadow-[inset_0_0_28px_4px_rgb(0_0_0/0.75)]" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { type TableArray } from '~/script/table'
import { getTableContent, replaceTableContent } from '~/xun/configuration/structure'
import type { TableConfiguration } from '~/xun/configuration/types'
import { type TableQuery } from '~/xun/renderer/renderer'
import TableView from '~/xun/renderer/TableView.vue'

defineOptions({
  name: 'TablePreview'
})

const props = defineProps<{
  /**
   * Table drawn small
   */
  configuration: TableConfiguration
  /**
   * Sample rows of the table, only the first ones are drawn
   */
  data?: TableArray
  /**
   * Smallest size the table shrinks to while fitting its columns, wider tables are cut off
   */
  minScale?: number
}>()

const rootElement = useTemplateRef('root-ref')
const contentElement = useTemplateRef('content-ref')

const visible = ref(false)
const rootWidth = ref(0)
const contentWidth = ref(0)

const scale = computed(() => {
  if (contentWidth.value === 0) return 0.42

  return Math.max(props.minScale ?? 0, Math.min(0.75, rootWidth.value / contentWidth.value))
})

const query: TableQuery = {
  order: null,
  limit: 12
}

const previewConfiguration = computed(() => {
  const content = getTableContent(props.configuration)

  return replaceTableContent(props.configuration, {
    ...content,
    settings: {
      ...content.settings,
      stickyHeaders: false
    }
  })
})

const observer = new IntersectionObserver((records) => {
  if (records.some((record) => record.isIntersecting)) {
    visible.value = true

    observer.disconnect()
  }
})

const resizeObserver = new ResizeObserver(() => {
  rootWidth.value = rootElement.value?.offsetWidth ?? 0
  contentWidth.value = contentElement.value?.offsetWidth ?? 0
})

watch(contentElement, (element) => {
  if (element) {
    resizeObserver.observe(element)
  }
})

onMounted(() => {
  if (!rootElement.value) return

  observer.observe(rootElement.value)
  resizeObserver.observe(rootElement.value)
})

onBeforeUnmount(() => {
  observer.disconnect()
  resizeObserver.disconnect()
})
</script>
