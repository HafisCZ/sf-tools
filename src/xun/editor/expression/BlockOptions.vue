<template>
  <SFDropdownMenu :anchor="props.anchor" float="right" position="bottom" @close="emit('close')" @scroll="loadMore">
    <div v-if="props.options.length > SEARCH_LIMIT" class="sticky -top-1 z-10 -mx-1 -mt-1 bg-surface p-1">
      <SFInput v-model="query" type="search" :aria-label="localize('search_blocks')" :placeholder="localize('search_blocks')" @update:model-value="showPage(0)" @keydown.enter.prevent="selectFirst" />
    </div>
    <ul ref="list-ref" role="menu" class="flex flex-col">
      <li v-for="option in renderedItems" :key="option.value" role="none">
        <SFButton variant="ghost" block role="menuitem" class="justify-start! px-3! font-normal!" :class="{ 'bg-accent-tint!': option.value === props.value }" :data-selected="option.value === props.value || undefined" @click="emit('select', option.value)">{{ option.label }}</SFButton>
      </li>
    </ul>
  </SFDropdownMenu>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFInput from '@library/SFInput.vue'
import { usePagedList } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import type { BlockOption } from '~/xun/configuration/types'

defineOptions({
  name: 'BlockOptions'
})

const props = defineProps<{
  /**
   * Edges of the menu button the list opens from
   */
  anchor: Rectangle
  /**
   * Choices of the menu
   */
  options: BlockOption[]
  /**
   * The current choice
   */
  value: string
}>()

const emit = defineEmits<{
  /**
   * A choice was clicked
   */
  select: [value: string]
  /**
   * The list should go away
   */
  close: []
}>()

const SEARCH_LIMIT = 12

const localize = useLocalize('tables')

const query = ref('')

const listElement = useTemplateRef('list-ref')

const matches = computed(() => {
  const search = query.value.trim().toLowerCase()

  return search ? props.options.filter((option) => option.label.toLowerCase().includes(search)) : props.options
})

const { renderedItems, showPage, loadMore } = usePagedList(matches, 50, listElement)

showPage(props.options.findIndex((option) => option.value === props.value))

function selectFirst() {
  const option = matches.value.at(0)

  if (option) {
    emit('select', option.value)
  }
}
</script>
