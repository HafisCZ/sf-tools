<template>
  <div ref="container-ref" data-content-container class="fixed z-[1001] max-h-96 min-w-40 overflow-y-auto rounded-md border border-line bg-surface p-1 text-body shadow-xl" :class="{ invisible: !size }" :style="style" @keydown="moveFocus">
    <slot>
      <ul role="menu" class="flex flex-col">
        <template v-for="(item, index) in props.items" :key="index">
          <li v-if="!isSelectable(item)" :role="item.type === 'divider' ? 'separator' : 'presentation'" :class="item.type === 'divider' ? 'mx-1 my-1 border-t border-line' : 'px-3 pt-2 pb-1 text-xs font-bold text-muted uppercase'">
            {{ item.type === 'header' ? item.label : '' }}
          </li>
          <li v-else role="none">
            <button
              type="button"
              role="menuitem"
              class="flex w-full cursor-pointer items-center gap-3 rounded px-3 py-2 text-left outline-none enabled:hover:bg-surface-hover focus-visible:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50"
              :class="{ 'text-accent': 'action' in item && item.active, 'bg-surface-hover': submenu?.index === index }"
              :disabled="item.disabled"
              :data-index="index"
              :aria-haspopup="'items' in item ? 'menu' : undefined"
              :aria-expanded="'items' in item ? submenu?.index === index : undefined"
              @click="choose(item, index, $event)"
              @pointerenter="hover(item, index, $event)"
            >
              <template v-if="item.image">
                <span v-if="isIconName(item.image)" class="flex w-4 shrink-0 justify-center">
                  <SFIcon :name="item.image" :class="{ 'text-muted': !('action' in item && item.active) }" />
                </span>
                <img v-else :src="item.image" alt="" class="h-4 w-6 rounded-sm object-contain" />
              </template>
              {{ item.label }}
              <SFIcon v-if="'items' in item" name="chevron-right" class="ml-auto pl-2 text-[10px] text-muted" />
            </button>
          </li>
        </template>
      </ul>
    </slot>
    <SFDropdownMenu v-if="submenu" :items="submenu.items" :anchor="submenu.anchor" float="right" position="right" @close="submenu = undefined" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { isSelectable, type DropdownItem } from '@utils/components'
import { onClickOutsideOf } from '@utils/focus'
import { isIconName } from '@utils/icons'
import { pickVisibleAxisPosition, type Rectangle } from '@utils/position'
import SFIcon from './SFIcon.vue'

defineOptions({
  name: 'SFDropdownMenu'
})

const props = defineProps<{
  /**
   * Items shown in the menu, with optional header rows and dividers between them
   */
  items?: DropdownItem[]
  /**
   * Viewport edges of the element the menu opens from
   */
  anchor: Rectangle
  /**
   * Direction the menu grows in: `right` starts at the anchor's left edge, `left` ends at its right edge
   */
  float: 'right' | 'left'
  /**
   * Side of the anchor the menu opens on: under it, or next to it aligned with its top edge
   */
  position: 'bottom' | 'right'
  /**
   * Width in pixels
   */
  width?: number
  /**
   * Height in pixels the menu grows to before it scrolls, 384 when not set
   */
  maxHeight?: number
}>()

const emit = defineEmits<{
  close: []
}>()

const size = shallowRef<{ width: number; height: number }>()

const submenu = shallowRef<{
  index: number
  items: DropdownItem[]
  anchor: Rectangle
}>()

const containerElement = useTemplateRef('container-ref')

const resizeObserver = new ResizeObserver(() => {
  const rectangle = containerElement.value?.getBoundingClientRect()

  if (rectangle) {
    size.value = { width: rectangle.width, height: rectangle.height }
  }
})

const GAP = 4

const style = computed(() => {
  const width = props.width === undefined ? undefined : `${props.width}px`
  const maxHeight = props.maxHeight === undefined ? undefined : `${props.maxHeight}px`

  if (!size.value) {
    return { top: '0px', left: '0px', width, maxHeight }
  }

  const anchor = props.anchor
  const measured = size.value

  if (props.position === 'right') {
    const sideLeft = pickVisibleAxisPosition(anchor.right + GAP, anchor.left - measured.width - GAP, measured.width, window.innerWidth)
    const sideTop = pickVisibleAxisPosition(anchor.top, anchor.bottom - measured.height, measured.height, window.innerHeight)

    return { top: `${sideTop}px`, left: `${sideLeft}px`, width, maxHeight }
  }

  const left = props.float === 'right' ? pickVisibleAxisPosition(anchor.left, anchor.right - measured.width, measured.width, window.innerWidth) : pickVisibleAxisPosition(anchor.right - measured.width, anchor.left, measured.width, window.innerWidth)

  const top = pickVisibleAxisPosition(anchor.bottom + GAP, anchor.top - measured.height - GAP, measured.height, window.innerHeight)

  return { top: `${top}px`, left: `${left}px`, width, maxHeight }
})

// Waits until the menu is visible, hidden elements can't take focus
watch(
  size,
  (value, previous) => {
    const container = containerElement.value

    if (!value || previous || !container) return

    const selected = container.querySelector<HTMLElement>('[role="menuitem"][data-selected]:not(:disabled)')
    const target = container.querySelector<HTMLElement>('input') ?? selected ?? container.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')

    // Focusing the search field would scroll the menu back to the top
    target?.focus({ preventScroll: true })

    selected?.scrollIntoView({ block: 'center' })
  },
  { flush: 'post' }
)

onMounted(() => {
  if (containerElement.value) {
    resizeObserver.observe(containerElement.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver.disconnect()
})

onClickOutsideOf([containerElement], close, { esc: true })

function close() {
  emit('close')
}

function isOwn(element: Element) {
  return element.closest('[data-content-container]') === containerElement.value
}

function getMenuItems() {
  return Array.from(containerElement.value?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []).filter(isOwn)
}

function moveFocus(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement && (event.key === 'Home' || event.key === 'End')) return
  if (event.target instanceof Element && !isOwn(event.target)) return

  const menuItems = getMenuItems()
  const index = menuItems.findIndex((element) => element === document.activeElement)

  let target: HTMLElement | undefined

  switch (event.key) {
    case 'ArrowRight': {
      const focused = menuItems[index]
      const item = focused ? props.items?.[Number(focused.dataset.index)] : undefined

      if (!focused || !item || !('items' in item)) return

      event.preventDefault()
      openSubmenu(item.items, Number(focused.dataset.index), focused)

      return
    }
    case 'ArrowDown':
      target = menuItems.at((index + 1) % menuItems.length)
      break
    case 'ArrowUp':
      target = menuItems.at(index <= 0 ? -1 : index - 1)
      break
    case 'Home':
      target = menuItems.at(0)
      break
    case 'End':
      target = menuItems.at(-1)
      break
    default:
      return
  }

  event.preventDefault()
  target?.focus()
}

function select(action: () => void) {
  action()

  close()
}

function closeAll(items: DropdownItem[]): DropdownItem[] {
  return items.map((item) => {
    if ('action' in item) {
      return {
        ...item,
        action: () => {
          item.action()
          close()
        }
      }
    } else if ('items' in item) {
      return {
        ...item,
        items: closeAll(item.items)
      }
    }

    return item
  })
}

function openSubmenu(items: DropdownItem[], index: number, element: HTMLElement) {
  const box = element.getBoundingClientRect()

  submenu.value = {
    index,
    items: closeAll(items),
    anchor: {
      top: box.top,
      bottom: box.bottom,
      left: box.left,
      right: box.right
    }
  }
}

function choose(item: DropdownItem, index: number, event: MouseEvent) {
  if ('action' in item) {
    select(item.action)
  } else if ('items' in item && submenu.value?.index !== index) {
    openSubmenu(item.items, index, event.currentTarget as HTMLElement)
  }
}

function hover(item: DropdownItem, index: number, event: PointerEvent) {
  if (submenu.value?.index === index) return

  if ('items' in item && !item.disabled) {
    openSubmenu(item.items, index, event.currentTarget as HTMLElement)
  } else {
    submenu.value = undefined
  }
}
</script>
