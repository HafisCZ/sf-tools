<template>
  <button
    type="button"
    role="switch"
    class="inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border p-0.5 outline-none transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    :class="modelValue ? 'border-accent bg-accent' : 'border-line-strong bg-page'"
    :aria-checked="modelValue"
    :aria-label="props.label"
    @click="modelValue = !modelValue"
  >
    <span class="size-3.5 rounded-full transition" :class="modelValue ? 'translate-x-4 bg-black' : 'bg-muted'" />
  </button>
</template>

<script setup lang="ts">
defineOptions({
  name: 'SFSwitch'
})

const props = defineProps<{
  /**
   * Accessible name of the switch
   */
  label: string
}>()

const modelValue = defineModel<boolean>({ required: true })
</script>
