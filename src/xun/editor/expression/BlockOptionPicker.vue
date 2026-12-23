<template>
  <SFDropdownMenu :anchor="props.anchor" :width="348" float="right" position="bottom" @close="emit('close')" @scroll="loadMore">
    <div v-if="props.options.length > SEARCH_LIMIT" class="sticky -top-1 z-10 -mx-1 -mt-1 border-b border-line bg-surface p-1">
      <SFInput v-model="query" type="search" :aria-label="localize('search_blocks')" :placeholder="localize('search_blocks')" @update:model-value="showPage(0)" @keydown.enter.prevent="selectFirst" />
    </div>
    <ul ref="list-ref" role="menu" class="flex flex-col py-1">
      <template v-for="row in renderedItems" :key="row.key">
        <ValueListHeading v-if="row.kind === 'heading'" :title="row.title" :count="row.count" :open="search === '' ? open.has(row.family) : undefined" @toggle="toggle(row.family)" />
        <ValueListItem
          v-else
          :label="row.option.label"
          :dot="props.dot"
          :swatch="row.option.color"
          :image="!row.option.color && getValue(row.option.value).image ? getValue(row.option.value).text : undefined"
          :value="row.option.color ? undefined : getValue(row.option.value).text"
          :active="row.option.value === props.value"
          @select="emit('select', row.option.value)"
        />
      </template>
    </ul>
  </SFDropdownMenu>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from 'vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFInput from '@library/SFInput.vue'
import { usePagedList } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { HEADER_FAMILIES, type HeaderFamily } from '~/script/expression-config'
import type { BlockMenuOption } from '~/xun/configuration/types'
import { getHeaderFamilyTitle } from '~/xun/editor/expression/forms'
import ValueListHeading from '~/xun/editor/inputs/ValueListHeading.vue'
import ValueListItem from '~/xun/editor/inputs/ValueListItem.vue'

type OptionValue = {
  text: string
  image: boolean
}

type OptionRow =
  | {
      kind: 'heading'
      key: string
      family: HeaderFamily
      title: string
      count: number
    }
  | {
      kind: 'option'
      key: string
      option: BlockMenuOption
    }

defineOptions({
  name: 'BlockOptionPicker'
})

const props = defineProps<{
  /**
   * Edges of the menu button the list opens from
   */
  anchor: Rectangle
  /**
   * Choices of the menu
   */
  options: BlockMenuOption[]
  /**
   * The current choice
   */
  value: string
  /**
   * Value of the first row with a choice swapped in, shown next to it
   */
  describe: (value: string) => OptionValue
  /**
   * Color of the small square in front of each choice
   */
  dot?: string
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

const search = computed(() => query.value.trim().toLowerCase())

const matches = computed(() => (search.value ? props.options.filter((option) => option.label.toLowerCase().includes(search.value)) : props.options))

const currentFamily = props.options.find((option) => option.value === props.value)?.family

const SHORT_LIST = 10

const open = reactive(new Set<HeaderFamily>(props.options.length <= SHORT_LIST ? HEADER_FAMILIES : currentFamily ? [currentFamily] : []))

const rows = computed((): OptionRow[] => {
  const toRow = (option: BlockMenuOption): OptionRow => ({
    kind: 'option',
    key: `option-${option.value}`,
    option
  })

  if (!props.options.some((option) => option.family !== undefined)) {
    return matches.value.map(toRow)
  }

  return HEADER_FAMILIES.flatMap((family): OptionRow[] => {
    const options = matches.value.filter((option) => (option.family ?? 'other') === family)
    if (options.length === 0) return []

    const heading: OptionRow = {
      kind: 'heading',
      key: `family-${family}`,
      family,
      title: getHeaderFamilyTitle(family),
      count: options.length
    }

    return search.value !== '' || open.has(family) ? [heading, ...options.map(toRow)] : [heading]
  })
})

const { renderedItems, showPage, loadMore } = usePagedList(rows, 50, listElement)

showPage(rows.value.findIndex((row) => row.kind === 'option' && row.option.value === props.value))

const values = new Map<string, OptionValue>()

function getValue(value: string) {
  let described = values.get(value)

  if (!described) {
    described = props.describe(value)
    values.set(value, described)
  }

  return described
}

function toggle(family: HeaderFamily) {
  if (!open.delete(family)) {
    open.add(family)
  }
}

function selectFirst() {
  const option = matches.value.at(0)

  if (option) {
    emit('select', option.value)
  }
}
</script>
