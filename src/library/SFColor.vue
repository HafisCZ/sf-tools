<template>
  <div class="flex flex-col gap-1.5" :class="{ 'shrink-0': props.compact }">
    <label v-if="props.label" :for="id" class="font-bold text-white">{{ props.label }}</label>
    <button
      :id="id"
      ref="trigger-ref"
      type="button"
      v-bind="$attrs"
      class="flex cursor-pointer items-center gap-2 rounded-md border bg-surface leading-5 text-body outline-none focus-visible:border-accent"
      :class="[open ? 'border-accent' : 'border-line', props.size === 'sm' ? 'min-h-8.5' : 'min-h-9.5', props.compact ? 'w-9.5 justify-center' : 'w-full px-3 text-left']"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="toggle"
    >
      <span class="size-4.5 shrink-0 rounded border border-white/35" :style="swatchStyle" />
      <template v-if="!props.compact">
        <span class="min-w-0 flex-auto truncate" :class="{ 'text-faint': !modelValue }">{{ shownColor?.toUpperCase() ?? props.fallback }}</span>
        <SFIcon v-if="props.fallback === undefined" name="chevron-down" class="text-muted" :class="{ 'rotate-180': open }" />
      </template>
    </button>
    <Teleport to="body">
      <SFDropdownMenu v-if="open && position" :anchor="position" :width="268" float="right" position="bottom" @close="close">
        <div class="p-2" role="dialog" :aria-label="props.label ?? String($attrs['aria-label'] ?? '')">
          <SFColorPicker v-model="modelValue" />
        </div>
      </SFDropdownMenu>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { useDropdown } from '@utils/interactions'
import SFColorPicker from './SFColorPicker.vue'
import SFDropdownMenu from './SFDropdownMenu.vue'
import SFIcon from './SFIcon.vue'

defineOptions({
  name: 'SFColor',
  inheritAttrs: false
})

const props = defineProps<{
  /**
   * Text shown above the field, also its accessible name
   */
  label?: string
  /**
   * Shows only the swatch, for tight rows; give it an aria-label
   */
  compact?: boolean
  /**
   * Color in use while none is set, shown in grey and without the arrow of the field
   */
  fallback?: string
  /**
   * Height of the field, `sm` for dense panels
   */
  size?: 'sm' | 'md'
}>()

const modelValue = defineModel<string | null>({ required: true })

const id = useId()

const triggerElement = useTemplateRef('trigger-ref')

const { open, position, toggle, close } = useDropdown(triggerElement, triggerElement)

const shownColor = computed(() => modelValue.value ?? (props.fallback?.startsWith('#') ? props.fallback : null))

const swatchStyle = computed(() => (shownColor.value ? { background: shownColor.value } : { background: 'repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.2) 0 3px, transparent 3px 6px)' }))
</script>
