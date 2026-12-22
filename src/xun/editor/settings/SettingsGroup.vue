<template>
  <section class="border-t border-line">
    <div class="relative">
      <SFHeading level="6">
        <div v-if="props.alwaysOpen" class="flex min-h-9.5 items-center px-5 py-2.75 leading-5">
          <span :class="{ 'text-muted': !available }">{{ props.title }}</span>
        </div>
        <SFButton v-else variant="ghost" block class="justify-start! gap-3! rounded-none! border-0! px-5! py-2.75! disabled:cursor-default! disabled:opacity-100!" :disabled="!available" :aria-expanded="open" :aria-controls="contentId" @click="props.editor.toggleGroup(props.id)">
          <SFIcon name="chevron-down" class="text-[10px] text-muted transition" :class="[{ '-rotate-90': !open }, { invisible: !available }]" />
          <span :class="{ 'text-muted': !available }">{{ props.title }}</span>
        </SFButton>
      </SFHeading>
      <span v-if="props.summary && !open" class="pointer-events-none absolute top-1/2 max-w-1/2 -translate-y-1/2 truncate text-faint" :class="enabled === undefined ? 'right-5' : 'right-17'">{{ props.summary }}</span>
      <SFSwitch v-if="enabled !== undefined" v-model="enabled" class="absolute top-1/2 right-5 -translate-y-1/2" :label="props.title" />
    </div>
    <div v-if="open" :id="contentId" class="flex flex-col gap-2.5 pt-1 pr-5 pb-3.5" :class="props.alwaysOpen ? 'pl-8' : 'pl-10'">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFSwitch from '@library/SFSwitch.vue'
import type { TableEditorState } from '~/xun/editor/editor-state'

defineOptions({
  name: 'SettingsGroup'
})

const props = defineProps<{
  /**
   * Name shown on the button that opens the group
   */
  title: string
  /**
   * Remembers whether the group is open, the same for every part
   */
  id: string
  /**
   * What is set in the group, shown at the right while it is closed
   */
  summary?: string
  /**
   * Keeps the group open, with no way to close it
   */
  alwaysOpen?: boolean
  /**
   * The editor the group is in, it keeps which groups are open
   */
  editor: TableEditorState
}>()

const enabled = defineModel<boolean | undefined>('enabled', { default: undefined })

defineSlots<{
  /**
   * Settings in the group
   */
  default(): unknown
}>()

const contentId = useId()

const available = computed(() => enabled.value !== false)
const open = computed(() => available.value && (props.alwaysOpen || props.editor.isGroupOpen(props.id)))
</script>
