<template>
  <div ref="list-ref" class="flex min-w-0 basis-full flex-col gap-1.5" role="group" :aria-label="localize('parameters')">
    <div v-for="(name, index) in parameters" :key="`${index}:${resets}`" class="flex items-center gap-1.5">
      <div class="min-w-0 flex-1">
        <SFInput :model-value="name" size="sm" :aria-label="localize('parameter_name')" @change="rename(index, $event)" />
      </div>
      <SFButton variant="ghost" icon class="size-8.5! min-h-0! shrink-0 border-0! p-0! text-[11px]! text-muted!" :aria-label="localize('remove_parameter')" :title="localize('remove_parameter')" @click="emit('remove', index)">
        <SFIcon name="xmark" />
      </SFButton>
    </div>
    <SFButton variant="ghost" size="sm" class="gap-1.5! self-start px-2.5! font-normal!" @click="add">
      <SFIcon name="plus" class="text-xs" />
      {{ localize('add_parameter') }}
    </SFButton>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import { useLocalize } from '@utils/localization'

defineOptions({
  name: 'ParameterList'
})

const emit = defineEmits<{
  /**
   * A parameter was removed, every call of the function loses it too
   */
  remove: [index: number]
}>()

const parameters = defineModel<string[]>({ required: true })

const localize = useLocalize('tables')

const listElement = useTemplateRef('list-ref')

const resets = ref(0)

function rename(index: number, event: Event) {
  const name = (event.target as HTMLInputElement).value.trim()

  if (name) {
    parameters.value = parameters.value.map((entry, position) => (position === index ? name : entry))
  } else {
    resets.value++
  }
}

async function add() {
  const names = parameters.value
  const base = localize('new_parameter')

  let name = base

  for (let number = 2; names.includes(name); number++) {
    name = `${base} ${number}`
  }

  parameters.value = [...names, name]

  await nextTick()

  const input = listElement.value?.querySelectorAll('input')[names.length]

  input?.focus()
  input?.select()
}
</script>
