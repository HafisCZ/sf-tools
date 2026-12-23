<template>
  <SFDropdownMenu :anchor="props.anchor" :width="Math.max(348, props.anchor.right - props.anchor.left)" :max-height="480" float="left" position="bottom" @close="emit('close')">
    <div class="sticky -top-1 z-10 -mx-1 -mt-1 border-b border-line bg-surface p-1">
      <SFInput v-model="query" type="search" :aria-label="localize.global('general.search')" :placeholder="localize.global('general.search')" @keydown.enter.prevent="selectFirst" />
    </div>
    <ul ref="list-ref" role="menu" class="flex flex-col py-1">
      <ValueListItem v-for="option in shownOptions" :key="option.value" :label="option.label" :icon="option.icon" :value="option.description" :active="option.active" @select="emit('option', option.value)" />
      <template v-for="group in groups" :key="group.section">
        <ValueListHeading :title="group.title" :count="group.entries.length" :open="search === '' ? open.has(group.section) : undefined" @toggle="toggle(group.section)" />
        <template v-if="search !== '' || open.has(group.section)">
          <ValueListItem
            v-for="entry in group.entries"
            :key="entry.key"
            :label="entry.label"
            :dot="getCategoryColor(entry.category)"
            :swatch="entry.section === 'colors' ? describe(entry.block) : undefined"
            :image="entry.image ? describe(entry.block) : undefined"
            :value="entry.section === 'colors' || entry.image ? undefined : describe(entry.block)"
            :active="isCurrent(entry.block)"
            @select="emit('select', entry.block)"
          />
        </template>
      </template>
    </ul>
    <div class="sticky -bottom-1 -mx-1 -mb-1 border-t border-line bg-surface p-1">
      <SFButton variant="ghost" block class="justify-start! gap-2! px-2.5! py-1.5! text-sm! font-normal!" @click="emit('formula')">
        <span class="flex w-4 shrink-0 justify-center text-muted">
          <SFIcon name="code" />
        </span>
        <span class="flex-1 text-left">{{ localize('build_formula') }}</span>
        <SFIcon name="chevron-right" class="text-[10px] text-faint" />
      </SFButton>
    </div>
  </SFDropdownMenu>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { HEADER_FAMILIES, TABLE_EXPRESSION_CONFIG, type HeaderFamily } from '~/script/expression-config'
import { fitsType, getBlockCategory, getNodeType, isBlock } from '~/xun/configuration/blocks'
import { getCategoryColor } from '~/xun/configuration/definitions/categories'
import type { BlockCategory, BlockExpressionScope, BlockValueType, TableBlock, TableNode } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { createAvailableBlocks } from '~/xun/editor/expression/available-blocks'
import ValueListHeading from '~/xun/editor/inputs/ValueListHeading.vue'
import ValueListItem from '~/xun/editor/inputs/ValueListItem.vue'
import { describeValue, getHeaderFamilyTitle } from '~/xun/editor/expression/forms'
import { getSimpleValue, isSimpleValue } from '~/xun/editor/expression/expression-text'
import type { ValuePickerOption } from '~/xun/editor/types'

type ValueSection = 'table' | 'colors' | HeaderFamily

type ValueEntry = {
  key: string
  section: ValueSection
  category: BlockCategory
  block: TableBlock
  label: string
  image: boolean
}

type ValueGroup = {
  section: ValueSection
  title: string
  entries: ValueEntry[]
}

defineOptions({
  name: 'ValuePicker'
})

const props = defineProps<{
  /**
   * Edges of the field the list opens from
   */
  anchor: Rectangle
  /**
   * Types that fit, only those are listed
   */
  accepts: BlockValueType[]
  /**
   * What the edited field can use
   */
  scope: BlockExpressionScope
  /**
   * What the field holds now, marked in the list
   */
  current: TableNode
  /**
   * Choices listed before the values
   */
  options?: ValuePickerOption[]
  /**
   * The editor whose table the values come from
   */
  editor: TableEditorState
}>()

const emit = defineEmits<{
  /**
   * A value was picked
   */
  select: [block: TableBlock]
  /**
   * One of the choices before the values was picked
   */
  option: [value: string]
  /**
   * The block editor was asked for
   */
  formula: []
  /**
   * The list should go away
   */
  close: []
}>()

const localize = useLocalize('tables')

const query = ref('')

const listElement = useTemplateRef('list-ref')

const search = computed(() => query.value.trim().toLowerCase())

watch(search, () => listElement.value?.parentElement?.scrollTo({ top: 0 }), { flush: 'post' })

const entries = computed((): ValueEntry[] => {
  const variables = props.editor.variables.value
  const colors = props.accepts.includes('color')
  const images = props.accepts.includes('image')

  return createAvailableBlocks(props.scope, variables, props.editor.type.value, false).flatMap((block) => {
    const value = getSimpleValue(block, variables)
    const type = getNodeType(block, variables)
    if (!value || !(images ? type === 'image' : fitsType(type, props.accepts))) return []

    const section = getSection(block)
    if (section === 'colors' && !colors) return []

    return {
      key: block.id,
      section,
      category: getBlockCategory(block.type),
      block,
      label: value.label,
      image: type === 'image'
    }
  })
})

const SECTIONS: ValueSection[] = ['table', 'colors', ...HEADER_FAMILIES]

const groups = computed((): ValueGroup[] => {
  const matches = entries.value.filter((entry) => entry.label.toLowerCase().includes(search.value))

  return SECTIONS.map((section) => ({
    section,
    title: section === 'table' || section === 'colors' ? localize(`value_sections.${section}`) : getHeaderFamilyTitle(section),
    entries: matches.filter((entry) => entry.section === section)
  })).filter((group) => group.entries.length > 0)
})

const shownOptions = computed(() => (props.options ?? []).filter((option) => option.label.toLowerCase().includes(search.value)))

const SHORT_LIST = 10

const open = reactive(new Set<ValueSection>(entries.value.length <= SHORT_LIST ? SECTIONS : isSimpleValue(props.current) ? ['table', 'colors', getSection(props.current)] : ['table', 'colors']))

function getSection(block: TableBlock): ValueSection {
  if (block.type === 'header') {
    return TABLE_EXPRESSION_CONFIG.find(block.options.header ?? '', 'header')?.family ?? 'other'
  }

  return block.type === 'constant' ? 'colors' : 'table'
}

function toggle(section: ValueSection) {
  if (!open.delete(section)) {
    open.add(section)
  }
}

function isCurrent(block: TableBlock) {
  const current = props.current

  return isBlock(current) && current.type === block.type && JSON.stringify(current.options) === JSON.stringify(block.options)
}

function describe(block: TableBlock) {
  return describeValue(props.editor.evaluate(block, props.scope, props.editor.previewRow.value))
}

function selectFirst() {
  if (search.value === '') return

  const option = shownOptions.value.at(0)
  const entry = groups.value.at(0)?.entries.at(0)

  if (option) {
    emit('option', option.value)
  } else if (entry) {
    emit('select', entry.block)
  }
}
</script>
