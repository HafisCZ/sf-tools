<template>
  <li v-if="props.open === undefined" role="presentation" class="px-3 pt-2 pb-1 text-xs font-bold text-muted uppercase">{{ props.title }}</li>
  <li v-else role="none">
    <SFButton variant="ghost" block role="menuitem" class="justify-start! gap-2! px-2.5! py-1.5! text-sm! font-normal!" :aria-expanded="props.open" @click="emit('toggle')">
      <span class="flex w-4 shrink-0 justify-center text-[10px] text-muted">
        <SFIcon name="chevron-down" class="transition" :class="{ '-rotate-90': !props.open }" />
      </span>
      <span class="min-w-0 flex-1 truncate text-left text-xs font-bold text-muted uppercase">{{ props.title }}</span>
      <span class="shrink-0 text-xs text-faint">{{ props.count }}</span>
    </SFButton>
  </li>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'

defineOptions({
  name: 'ValueListHeading'
})

const props = defineProps<{
  /**
   * Name of the group
   */
  title: string
  /**
   * Number of entries in the group, shown while it folds
   */
  count?: number
  /**
   * Whether the group is open, a plain heading that does not fold when left out
   */
  open?: boolean
}>()

const emit = defineEmits<{
  /**
   * The heading was clicked to open or close the group
   */
  toggle: []
}>()
</script>
