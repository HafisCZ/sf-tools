<template>
  <SFDropdownMenu :anchor="props.anchor" :width="348" :max-height="480" float="left" position="bottom" @close="emit('close')">
    <div class="sticky -top-1 z-10 -mx-1 -mt-1 border-b border-line bg-surface p-1">
      <SFInput v-model="query" type="search" :aria-label="localize.global('general.search')" :placeholder="localize.global('general.search')" @keydown.enter.prevent="selectFirst" />
    </div>
    <ul ref="list-ref" role="menu" class="flex flex-col py-1">
      <li v-for="option in shownOptions" :key="option.value" role="none">
        <SFButton variant="ghost" block role="menuitem" class="justify-start! gap-2! px-2.5! py-1.5! text-sm! font-normal!" :class="{ 'bg-accent-tint!': option.active }" @click="emit('option', option.value)">
          <span class="flex w-4 shrink-0 justify-center text-muted">
            <SFIcon :name="option.icon" />
          </span>
          <span class="min-w-0 flex-1 truncate text-left">{{ option.label }}</span>
          <span class="shrink-0 text-faint">{{ option.description }}</span>
        </SFButton>
      </li>
      <template v-for="group in groups" :key="group.section">
        <li v-if="search === ''" role="none">
          <SFButton variant="ghost" block role="menuitem" class="justify-start! gap-2! px-2.5! py-1.5! text-sm! font-normal!" :aria-expanded="open.has(group.section)" @click="toggle(group.section)">
            <span class="flex w-4 shrink-0 justify-center text-[10px] text-muted">
              <SFIcon name="chevron-down" class="transition" :class="{ '-rotate-90': !open.has(group.section) }" />
            </span>
            <span class="min-w-0 flex-1 truncate text-left text-xs font-bold text-muted uppercase">{{ group.title }}</span>
            <span class="shrink-0 text-xs text-faint">{{ group.entries.length }}</span>
          </SFButton>
        </li>
        <li v-else role="presentation" class="px-3 pt-2 pb-1 text-xs font-bold text-muted uppercase">{{ group.title }}</li>
        <template v-if="search !== '' || open.has(group.section)">
          <li v-for="entry in group.entries" :key="entry.key" role="none">
            <SFButton variant="ghost" block role="menuitem" class="justify-start! gap-2! px-2.5! py-1.5! text-sm! font-normal!" :class="{ 'bg-accent-tint!': isCurrent(entry.block) }" :data-selected="isCurrent(entry.block) ? '' : undefined" @click="emit('select', entry.block)">
              <span class="flex w-4 shrink-0 justify-center">
                <span class="size-1.5 rounded-xs" :style="{ background: getCategoryColor(entry.category) }" />
              </span>
              <span class="min-w-0 flex-1 truncate text-left">{{ entry.label }}</span>
              <span v-if="entry.section === 'colors'" class="size-3 shrink-0 rounded-xs border border-white/35" :style="{ background: describe(entry.block) }" />
              <img v-else-if="entry.image" :src="describe(entry.block)" alt="" class="size-5 shrink-0 object-contain" />
              <span v-else class="max-w-32 shrink-0 truncate text-faint">{{ describe(entry.block) }}</span>
            </SFButton>
          </li>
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
import type { TableEditorState } from '~/xun/editor/editor'
import { createAvailableBlocks } from '~/xun/editor/expression/block-list'
import { describeValue } from '~/xun/editor/expression/forms'
import { getSimpleValue, isSimpleValue } from '~/xun/editor/expression/preview'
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
    title: localize(`value_sections.${section}`),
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
  return describeValue(props.editor.evaluate(block, props.scope, props.editor.player.value))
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
