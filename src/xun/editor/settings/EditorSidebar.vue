<template>
  <aside class="flex w-[30vw] flex-col overflow-hidden border-l border-line bg-surface shadow-2xl shadow-black/40" :aria-label="props.title">
    <div class="flex h-12 shrink-0 items-center gap-2.5 border-b border-line pr-2 pl-5">
      <slot name="title">
        <SFHeading level="6" class="min-w-0 truncate text-base!">{{ props.title }}</SFHeading>
      </slot>
      <div v-if="slots.actions" class="ml-auto flex shrink-0 items-center gap-1">
        <slot name="actions" />
      </div>
      <SFButton v-else-if="props.closable" variant="ghost" icon class="ml-auto size-8! min-h-0! text-xs!" :aria-label="localize.global('dialog.shared.close')" :title="localize.global('dialog.shared.close')" @click="emit('close')">
        <SFIcon name="xmark" />
      </SFButton>
    </div>
    <slot name="tabs" />
    <div class="min-h-0 flex-1 overflow-y-auto">
      <slot />
    </div>
    <slot name="footer" />
  </aside>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'

defineOptions({
  name: 'EditorSidebar'
})

const props = defineProps<{
  /**
   * Name of what is edited
   */
  title: string
  /**
   * Shows the close button
   */
  closable?: boolean
}>()

const emit = defineEmits<{
  /**
   * The close button was clicked
   */
  close: []
}>()

const slots = defineSlots<{
  /**
   * Header text in place of the title
   */
  title?(): unknown
  /**
   * Buttons at the end of the header, in place of the close button
   */
  actions?(): unknown
  /**
   * Tabs under the header
   */
  tabs?(): unknown
  /**
   * What is edited
   */
  default(): unknown
  /**
   * A bar at the bottom
   */
  footer?(): unknown
}>()

const localize = useLocalize('tables')
</script>
