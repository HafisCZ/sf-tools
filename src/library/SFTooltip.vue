<template>
  <div ref="container-ref" class="contents" @mouseenter="show" @mouseleave="hide" @focusin="showFocused" @focusout="hide">
    <slot />
  </div>
  <Teleport to="body">
    <div v-if="open" ref="tooltip-ref" role="tooltip" class="pointer-events-none fixed z-[1002] rounded-md border border-line bg-surface px-3 py-2 text-body shadow-xl" :class="[props.fitContent ? 'w-max max-w-screen' : 'max-w-[380px]', { invisible: !style }]" :style="style">
      <slot name="content">{{ props.content }}</slot>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { pickVisibleAxisPosition, useAnimationFramePosition, type Rectangle } from '@utils/position'

defineOptions({
  name: 'SFTooltip'
})

const props = withDefaults(
  defineProps<{
    /**
     * Text shown in the tooltip
     */
    content?: string
    /**
     * Side of the element the tooltip opens on, `bottom left` opens below it with the left edges aligned. Opens on the opposite side when there is no room
     */
    position?: 'bottom left' | 'bottom' | 'bottom right' | 'top left' | 'top' | 'top right' | 'right' | 'left'
    /**
     * Grows with the content up to the width of the screen, instead of wrapping it at the default width
     */
    fitContent?: boolean
  }>(),
  {
    content: undefined,
    position: 'bottom',
    fitContent: false
  }
)

defineSlots<{
  default(): unknown
  /**
   * Replaces the tooltip text
   */
  content?(): unknown
}>()

const open = ref(false)

const containerElement = useTemplateRef('container-ref')
const tooltipElement = useTemplateRef('tooltip-ref')

// The container is display: contents and has no box of its own
const anchor = useAnimationFramePosition(open, () => containerElement.value?.firstElementChild?.getBoundingClientRect())

const GAP = 4

const style = computed(() => {
  const rectangle = anchor.value
  const tooltip = tooltipElement.value

  if (!rectangle || !tooltip) return undefined

  const width = tooltip.offsetWidth
  const height = tooltip.offsetHeight

  const left = getLeft(rectangle, width)
  const top = getTop(rectangle, height)

  return { top: `${top}px`, left: `${left}px` }
})

function getLeft(rectangle: Rectangle, width: number) {
  const center = (rectangle.left + rectangle.right - width) / 2
  const before = rectangle.left - width - GAP
  const after = rectangle.right + GAP
  const alignedLeft = rectangle.left
  const alignedRight = rectangle.right - width

  switch (props.position) {
    case 'left':
      return pickVisibleAxisPosition(before, after, width, window.innerWidth)
    case 'right':
      return pickVisibleAxisPosition(after, before, width, window.innerWidth)
    case 'bottom left':
    case 'top left':
      return pickVisibleAxisPosition(alignedLeft, alignedRight, width, window.innerWidth)
    case 'bottom right':
    case 'top right':
      return pickVisibleAxisPosition(alignedRight, alignedLeft, width, window.innerWidth)
    default:
      return pickVisibleAxisPosition(center, center, width, window.innerWidth)
  }
}

function getTop(rectangle: Rectangle, height: number) {
  const center = (rectangle.top + rectangle.bottom - height) / 2
  const above = rectangle.top - height - GAP
  const below = rectangle.bottom + GAP

  switch (props.position) {
    case 'left':
    case 'right':
      return pickVisibleAxisPosition(center, center, height, window.innerHeight)
    case 'top left':
    case 'top':
    case 'top right':
      return pickVisibleAxisPosition(above, below, height, window.innerHeight)
    default:
      return pickVisibleAxisPosition(below, above, height, window.innerHeight)
  }
}

function show() {
  open.value = true
}

function showFocused(event: FocusEvent) {
  if (event.target instanceof Element && event.target.matches(':focus-visible')) {
    show()
  }
}

function hide() {
  open.value = false
}
</script>
