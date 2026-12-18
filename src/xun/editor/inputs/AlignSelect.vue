<template>
  <div class="flex">
    <button
      ref="trigger-ref"
      type="button"
      class="flex min-h-8.5 w-full cursor-pointer items-center gap-2 rounded-md border bg-surface px-3 py-1.5 text-left leading-5 text-body outline-none focus-visible:border-accent"
      :class="open ? 'border-accent' : 'border-line'"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-label="`${props.label}: ${shownLabel}`"
      @click="toggle"
    >
      <span v-if="shown" class="flex size-4.5 shrink-0 flex-col gap-0.5 rounded-[3px] p-0.5" :class="shown.icon" aria-hidden="true">
        <span class="h-0.5 w-2.5 rounded-full bg-current" />
        <span class="h-0.5 w-1.5 rounded-full bg-current" />
      </span>
      <span class="min-w-0 flex-auto truncate">{{ shownLabel }}</span>
      <SFIcon name="chevron-down" class="text-muted" :class="{ 'rotate-180': open }" />
    </button>
    <Teleport to="body">
      <SFDropdownMenu v-if="open && position" :anchor="position" :width="Math.max(position.right - position.left, MENU_WIDTH)" float="right" position="bottom" @close="close">
        <div class="flex flex-col gap-1" role="dialog" :aria-label="props.label">
          <button v-if="!props.base" type="button" class="flex w-full cursor-pointer items-center rounded px-3 py-2 text-left outline-none" :class="shown === null ? 'bg-accent-tint' : 'hover:bg-surface-hover focus-visible:bg-surface-hover'" :aria-pressed="shown === null" @click="pick(null)">
            {{ localize('inherit') }}
          </button>
          <div class="grid grid-cols-3 gap-1">
            <button
              v-for="entry in ALIGNMENTS"
              :key="entry.value"
              type="button"
              class="flex min-w-0 cursor-pointer items-center gap-2 rounded px-3 py-2 text-left outline-none"
              :class="entry === shown ? 'bg-accent-tint' : 'hover:bg-surface-hover focus-visible:bg-surface-hover'"
              :aria-pressed="entry === shown"
              @click="pick(entry)"
            >
              <span class="flex size-4.5 shrink-0 flex-col gap-0.5 rounded-[3px] p-0.5" :class="entry.icon" aria-hidden="true">
                <span class="h-0.5 w-2.5 rounded-full bg-current" />
                <span class="h-0.5 w-1.5 rounded-full bg-current" />
              </span>
              <span class="truncate">{{ localize(`alignments.${entry.value}`) }}</span>
            </button>
          </div>
        </div>
      </SFDropdownMenu>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import { useDropdown } from '@utils/interactions'
import { useLocalize } from '@utils/localization'
import type { TableAlignment, TableHorizontal, TableVertical } from '~/xun/configuration/types'

type AlignmentPosition = {
  value: string
  horizontal: TableHorizontal
  vertical: TableVertical
  icon: string
}

defineOptions({
  name: 'AlignSelect'
})

const props = defineProps<{
  /**
   * Accessible name of the field and its menu
   */
  label: string
  /**
   * The alignment used where nothing is set here, filling in a side that is not set
   */
  inherited: TableAlignment
  /**
   * The table's base style, which always keeps an alignment and has no Inherit choice
   */
  base?: boolean
}>()

const alignment = defineModel<TableAlignment>({ required: true })

const localize = useLocalize('tables')

const ICON_ITEMS: Record<TableHorizontal, string> = {
  left: 'items-start',
  center: 'items-center',
  right: 'items-end'
}

const ICON_JUSTIFY: Record<TableVertical, string> = {
  top: 'justify-start',
  middle: 'justify-center',
  bottom: 'justify-end'
}

const ALIGNMENTS: AlignmentPosition[] = (['top', 'middle', 'bottom'] as const).flatMap(function (vertical) {
  return (['left', 'center', 'right'] as const).map((horizontal) => ({
    value: `${vertical}_${horizontal}`,
    horizontal,
    vertical,
    icon: `border border-current/35 ${ICON_ITEMS[horizontal]} ${ICON_JUSTIFY[vertical]}`
  }))
})

const MENU_WIDTH = 440

const triggerElement = useTemplateRef('trigger-ref')

const { open, position, toggle, close } = useDropdown(triggerElement, triggerElement)

const shown = computed(() => {
  const own = alignment.value
  if (own.horizontal === null && own.vertical === null) return null

  const horizontal = own.horizontal ?? props.inherited.horizontal
  const vertical = own.vertical ?? props.inherited.vertical

  return ALIGNMENTS.find((entry) => entry.horizontal === horizontal && entry.vertical === vertical) ?? null
})

const shownLabel = computed(() => (shown.value ? localize(`alignments.${shown.value.value}`) : localize('inherit')))

function pick(entry: AlignmentPosition | null) {
  alignment.value = {
    horizontal: entry?.horizontal ?? null,
    vertical: entry?.vertical ?? null
  }
  close()
}
</script>
