<template>
  <div class="group/card relative overflow-hidden rounded-md">
    <button type="button" tabindex="-1" class="block w-full cursor-pointer text-left outline-none" :aria-label="configuration.name" @click="emit('open')">
      <div ref="preview-ref" class="pointer-events-none relative overflow-hidden bg-dialog" :class="props.compact ? 'h-44' : 'h-52'">
        <img v-if="previewUrl" :src="previewUrl" alt="" class="absolute top-0 left-0 max-w-none origin-top-left" :class="{ invisible: imageWidth === 0 }" :style="{ transform: `scale(${scale})` }" @load="readImageWidth" />
        <div class="absolute inset-0 bg-black/25 shadow-[inset_0_0_28px_4px_rgb(0_0_0/0.75)]" />
      </div>
    </button>
    <div class="absolute inset-x-0 bottom-0 flex items-center gap-2 border-t border-white/10 bg-surface/75 pr-2 backdrop-blur-md" :class="props.compact ? 'h-14 pl-3.5' : 'h-16 pl-4'">
      <button type="button" class="group flex min-w-0 flex-1 cursor-pointer flex-col items-stretch text-left outline-none" @click="emit('open')">
        <span class="truncate text-base font-bold text-white group-focus-visible:text-accent" :class="{ 'leading-5': props.compact }">{{ configuration.name }}</span>
        <span v-if="configuration.description" class="truncate text-white/75" :class="{ 'text-[13px] leading-[18px]': props.compact }" :title="configuration.description">{{ configuration.description }}</span>
      </button>
      <TypeLabel v-if="!props.compact" :type="configuration.type" class="text-white/75" />
      <div class="flex">
        <SFButton variant="ghost" icon class="w-8.5" :class="props.table.default ? 'text-accent!' : INACTIVE_CLASSES" :aria-label="localize('use_as_default')" :title="localize('use_as_default')" :aria-pressed="props.table.default" @click="pickAction('default')">
          <SFIcon name="star-solid" class="overflow-visible text-base" />
        </SFButton>
        <SFButton v-if="props.identifier" variant="ghost" icon class="w-8.5" :class="isDefaultHere ? 'text-accent!' : INACTIVE_CLASSES" :aria-label="localize('use_as_default_here')" :title="localize('use_as_default_here')" :aria-pressed="isDefaultHere" @click="pickAction('default-here')">
          <SFIcon name="bookmark" class="overflow-visible text-base" />
        </SFButton>
        <SFButton variant="ghost" icon class="w-8.5" :class="props.table.pinned ? 'text-white!' : INACTIVE_CLASSES" :aria-label="localize('pin_to_top')" :title="localize('pin_to_top')" :aria-pressed="props.table.pinned" @click="pickAction('pin')">
          <SFIcon name="thumbtack" class="overflow-visible text-base" />
        </SFButton>
        <SFButton ref="more-ref" variant="ghost" icon class="w-8.5" :class="open ? 'text-white!' : INACTIVE_CLASSES" :aria-label="localize('table_actions')" :title="localize('table_actions')" aria-haspopup="menu" :aria-expanded="open" @click="toggle">
          <SFIcon name="ellipsis-vertical" class="overflow-visible text-base" />
        </SFButton>
      </div>
    </div>
    <div class="pointer-events-none absolute inset-0 rounded-md transition" :class="props.active ? 'border-2 border-accent' : 'border border-white/10 group-hover/card:border-white/40'" />
    <Teleport to="body">
      <SFDropdownMenu v-if="open && position" :items="menuItems" :anchor="position" :width="220" float="left" position="bottom" @close="close" />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import { type DropdownItem } from '@utils/components'
import { useDropdown } from '@utils/interactions'
import { useLocalize } from '@utils/localization'
import TypeLabel from '~/pages/tables/components/TypeLabel.vue'
import type { SavedTable } from '~/pages/tables/table-store'
import type { TableAction } from '~/pages/tables/utils'

defineOptions({
  name: 'TableCard'
})

const props = defineProps<{
  /**
   * Saved table the card shows
   */
  table: SavedTable
  /**
   * Guild or player the card is shown for, adds the button for its own default
   */
  identifier?: string
  /**
   * Outlines the card as the open table
   */
  active?: boolean
  /**
   * Draws a smaller card without the page the table is for
   */
  compact?: boolean
}>()

const emit = defineEmits<{
  /**
   * The table was clicked
   */
  open: []
  /**
   * An action was picked
   */
  action: [action: TableAction]
  /**
   * The menu of the card opened or closed
   */
  menu: [open: boolean]
}>()

const localize = useLocalize('tables')

const INACTIVE_CLASSES = 'text-white/45! group-hover/card:text-white/75! hover:text-white!'

const moreButton = useTemplateRef('more-ref')

const { open, position, toggle, close } = useDropdown(
  () => moreButton.value?.$el as HTMLElement | undefined,
  () => moreButton.value?.$el as HTMLElement | undefined
)

const configuration = computed(() => props.table.configuration)

const isDefaultHere = computed(() => props.identifier !== undefined && props.table.defaultFor.includes(props.identifier))

const menuItems = computed((): DropdownItem[] => [
  { label: localize('edit'), image: 'pen-to-square', action: () => pickAction('edit') },
  { label: localize('duplicate'), image: 'clone', action: () => pickAction('duplicate') },
  { type: 'divider' },
  { label: localize.global('general.export'), image: 'file-export', action: () => pickAction('export') },
  { label: localize.global('general.delete'), image: 'trash-can', action: () => pickAction('delete') }
])

const previewElement = useTemplateRef('preview-ref')

const previewUrl = ref<string>()
const previewWidth = ref(0)
const imageWidth = ref(0)

const scale = computed(() => {
  if (imageWidth.value === 0) return 1

  return Math.max(props.compact ? 0.36 : 0, Math.min(0.75, previewWidth.value / imageWidth.value))
})

const resizeObserver = new ResizeObserver(() => {
  previewWidth.value = previewElement.value?.offsetWidth ?? 0
})

watch(open, (value) => emit('menu', value))

watch(
  () => props.table.preview,
  (preview) => {
    releasePreview()

    imageWidth.value = 0
    previewUrl.value = preview ? URL.createObjectURL(preview) : undefined
  },
  { immediate: true }
)

onMounted(() => {
  if (previewElement.value) {
    resizeObserver.observe(previewElement.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver.disconnect()
  releasePreview()
})

function releasePreview() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }
}

function readImageWidth(event: Event) {
  imageWidth.value = (event.target as HTMLImageElement).naturalWidth
}

function pickAction(action: TableAction) {
  close()
  emit('action', action)
}
</script>
