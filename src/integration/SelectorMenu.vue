<template>
  <SFButton ref="trigger-ref" variant="ghost" class="aria-expanded:bg-surface-hover" aria-haspopup="dialog" :aria-expanded="open" @click="toggle">
    <span class="relative flex shrink-0">
      <SFIcon v-if="open" name="xmark" class="absolute inset-0 m-auto text-lg" />
      <span class="flex" :class="{ invisible: open }">
        <slot name="icon" />
      </span>
    </span>
    <template v-if="props.entry">
      <span class="max-w-40 truncate">{{ props.entry.Name }}</span>
      <span class="text-xs text-[#7fc8e0] uppercase">{{ formatWorldName(props.entry.Data.prefix) }}</span>
    </template>
    <template v-else>{{ props.label }}</template>
  </SFButton>
  <Teleport to="body">
    <section
      v-if="open && position"
      ref="panel-ref"
      role="dialog"
      :aria-label="props.title"
      class="fixed z-20 flex max-h-[calc(100dvh-70px)] w-[min(340px,calc(100vw-32px))] flex-col overflow-y-auto rounded-lg border border-line bg-surface text-body shadow-xl"
      :style="{ top: `${position.bottom + 14}px`, left: `${getPanelLeft(position)}px` }"
    >
      <div class="relative shrink-0">
        <img src="/res/backgrounds/registration.webp" alt="" class="absolute inset-0 size-full object-cover object-[center_35%]" />
        <div class="absolute inset-0 bg-linear-to-b from-page/50 to-surface" />
        <div class="relative grid grid-cols-2 gap-2 p-3">
          <button type="button" class="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-black/50 text-xs font-bold text-body outline-none hover:border-accent focus-visible:border-accent" @click="props.selector.importEndpoint">
            <img src="/res/endpoint/account.webp" alt="" class="h-5 opacity-90" />
            {{ localize('login') }}
          </button>
          <button type="button" class="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-black/50 text-xs font-bold text-body outline-none hover:border-accent focus-visible:border-accent" @click="props.selector.importFiles">
            <SFIcon name="upload" class="text-lg" />
            {{ localize('import') }}
          </button>
        </div>
      </div>

      <div class="shrink-0 px-3 pb-2">
        <SFInput v-model="query" type="search" :aria-label="props.searchLabel" :placeholder="props.searchLabel" />
      </div>
      <div ref="scroller-ref" class="flex max-h-[420px] shrink-0 flex-col overflow-y-auto px-1.5 pb-1.5" @scroll="loadMore">
        <ul v-if="matchingEntries.length > 0" ref="list-ref" class="flex flex-col">
          <StatisticsIntegrationEntry v-for="entry in renderedEntries" :key="entry.LinkId" :entry="entry" :guild="props.guild" @select="select(entry)" />
        </ul>
        <SFParagraph v-else type="muted" size="sm" class="px-3 py-4 text-center">{{ localize('no_match') }}</SFParagraph>
      </div>
    </section>
  </Teleport>
</template>

<script setup lang="ts" generic="TEntry extends PlayerModel | GroupModel">
import { computed, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFParagraph from '@library/SFParagraph.vue'
import { usePagedList } from '@utils/components'
import { formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useAnimationFramePosition, type Rectangle } from '@utils/position'
import { type GroupModel } from '~/core/models/group'
import { type PlayerModel } from '~/core/models/player'
import { type Selector } from './selector'
import StatisticsIntegrationEntry from './StatisticsIntegrationEntry.vue'

defineOptions({
  name: 'SelectorMenu'
})

const props = defineProps<{
  /**
   * Imports and holds the entries
   */
  selector: Selector<TEntry>
  /**
   * Entry the page shows, its name and world are on the button
   */
  entry: TEntry | null
  /**
   * Text of the button without an entry
   */
  label?: string
  /**
   * Accessible name of the list
   */
  title: string
  /**
   * Placeholder of the search field
   */
  searchLabel: string
  /**
   * Shows the entries as guilds
   */
  guild?: boolean
}>()

const emit = defineEmits<{
  /**
   * An entry was picked, also the one already shown
   */
  select: [entry: TEntry]
}>()

defineSlots<{
  /**
   * Picture on the button, a cross covers it while the list is open
   */
  icon(): unknown
}>()

const localize = useLocalize('integration')

const triggerRef = useTemplateRef('trigger-ref')
const panelElement = useTemplateRef('panel-ref')
const scrollerElement = useTemplateRef('scroller-ref')
const listElement = useTemplateRef('list-ref')

const open = ref(false)

const query = ref('')

const triggerElement = computed((): HTMLElement | undefined => triggerRef.value?.$el)

const position = useAnimationFramePosition(open, () => triggerElement.value?.getBoundingClientRect())

const matchingEntries = computed(() => {
  const search = query.value.trim().toLowerCase()

  return search ? props.selector.entries.value.filter((entry) => entry.Name.toLowerCase().includes(search)) : props.selector.entries.value
})

const { renderedItems: renderedEntries, showPage, loadMore } = usePagedList(matchingEntries, 25, listElement)

watch(matchingEntries, () => {
  showPage(0)
  scrollerElement.value?.scrollTo({ top: 0 })
})

watch(
  panelElement,
  (element) => {
    if (element && window.matchMedia('(pointer: fine)').matches) {
      element.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
    }
  },
  { flush: 'post' }
)

function getPanelLeft(anchor: Rectangle) {
  const width = Math.min(340, window.innerWidth - 32)

  return Math.max(16, Math.min((anchor.left + anchor.right - width) / 2, window.innerWidth - width - 16))
}

function toggle() {
  if (open.value) {
    open.value = false
  } else {
    query.value = ''
    showPage(0)

    open.value = true
  }
}

function close() {
  if (panelElement.value?.contains(document.activeElement)) {
    triggerElement.value?.focus()
  }

  open.value = false
}

function select(entry: TEntry) {
  close()

  emit('select', entry)
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value || document.querySelector('main')?.getAttribute('aria-hidden') === 'true') return

  close()
}

window.addEventListener('keydown', handleKeydown, true)

onScopeDispose(() => window.removeEventListener('keydown', handleKeydown, true))
</script>
