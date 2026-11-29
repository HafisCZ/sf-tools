<template>
  <div class="flex items-center gap-[5px]">
    <div class="min-w-0 flex-1">
      <SFTooltip :content="localize('threads')">
        <SFNumber ref="threads-ref" v-model="threads" :aria-label="localize('threads')" :min="1" :max="MAX_THREADS" :step="1" centered />
      </SFTooltip>
    </div>
    <span>x</span>
    <div class="min-w-0 flex-1">
      <SFTooltip :content="localize('iterations')">
        <SFNumber ref="iterations-ref" v-model="iterations" :aria-label="localize('iterations')" :min="1" :step="1" centered />
      </SFTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, useTemplateRef, watch, type Ref } from 'vue'
import SFNumber from '@library/SFNumber.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { useLocalize } from '@utils/localization'
import { useComponentValidation } from '@utils/validations'
import { Store } from '~/core/store'

defineOptions({
  name: 'SimulatorSettings'
})

const props = defineProps<{
  /**
   * Prefix of the saved values, which are stored as `<storageKey>/threads` and `<storageKey>/iterations`
   */
  storageKey: string
  /**
   * Threads shown until a value is saved
   */
  defaultThreads: number
  /**
   * Iterations shown until a value is saved
   */
  defaultIterations: number
}>()

defineExpose({
  get threads() {
    return threads.value ?? Math.min(props.defaultThreads, MAX_THREADS)
  },
  get iterations() {
    return iterations.value ?? props.defaultIterations
  },
  get isValid() {
    return isValid.value
  }
})

const localize = useLocalize('simulator')

const MAX_THREADS = navigator.hardwareConcurrency || 4

const threads = ref(readSetting('threads', props.defaultThreads, MAX_THREADS))
const iterations = ref(readSetting('iterations', props.defaultIterations, Infinity))

const isValid = useComponentValidation(useTemplateRef('threads-ref'), useTemplateRef('iterations-ref'))

// Post flush, so the field gets the typed value before the capped one and rewrites its text
watch(threads, (value) => saveSetting(threads, 'threads', value, MAX_THREADS), { flush: 'post' })
watch(iterations, (value) => saveSetting(iterations, 'iterations', value, Infinity), { flush: 'post' })

function readSetting(name: string, defaultValue: number, max: number) {
  const value = Number(Store.shared.get(`${props.storageKey}/${name}`, defaultValue, true))

  return Number.isFinite(value) ? capSetting(value, max) : null
}

function saveSetting(setting: Ref<number | null>, name: string, value: number | null, max: number) {
  if (value === null) return

  const capped = capSetting(value, max)

  if (capped === value) {
    Store.shared.set(`${props.storageKey}/${name}`, String(value), true)
  } else {
    setting.value = capped
  }
}

function capSetting(value: number, max: number) {
  return Math.min(Math.max(value, 1), max)
}
</script>
