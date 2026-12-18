<template>
  <div class="flex flex-col gap-1.5">
    <label v-if="props.label || slots.label" :for="id" class="font-bold text-white" :class="{ 'text-center': props.centeredLabel }">
      <slot name="label">{{ props.label }}</slot>
    </label>
    <span class="relative flex">
      <span v-if="props.prefix" aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">{{ props.prefix }}</span>
      <input
        :id="id"
        ref="input-ref"
        v-model="text"
        v-bind="$attrs"
        type="text"
        :inputmode="allowsDecimals ? 'decimal' : 'numeric'"
        :placeholder="props.placeholder"
        class="w-full rounded-md border bg-surface leading-5 text-body outline-none read-only:text-muted read-only:caret-transparent placeholder:text-faint"
        :class="[props.size === 'sm' ? 'py-1.5' : 'py-2', BORDER_CLASSES[validationResult?.[0] ?? 'default'], props.prefix ? 'pl-6' : 'pl-3', props.suffix ? 'pr-8' : 'pr-3', { 'text-center': props.centered }]"
        :aria-invalid="validationResult?.[0] === 'error'"
        :aria-describedby="descriptionId"
        @change="clampValue"
        @keydown="handleKeydown"
        @paste="handlePaste"
        @focus="focused = true"
        @blur="focused = false"
      />
      <span v-if="props.suffix" aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">{{ props.suffix }}</span>
    </span>
    <SFValidation v-if="validationResult" :type="validationResult[0]" :message="validationResult[1]" :position="props.validationPosition" :anchor="inputElement" :anchor-focused="focused" />
    <SFParagraph v-if="props.description" :id="descriptionId" type="muted" size="sm">{{ props.description }}</SFParagraph>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { createDefaultNumberValidator, useValidation, type ValidationProps } from '@utils/validations'
import SFParagraph from './SFParagraph.vue'
import SFValidation from './SFValidation.vue'

defineOptions({
  name: 'SFNumber',
  inheritAttrs: false
})

const props = defineProps<
  ValidationProps<number> & {
    /**
     * Text shown above the field, also its accessible name
     */
    label?: string
    /**
     * Smaller grey text shown under the field
     */
    description?: string
    /**
     * Shows an error while the field is empty
     */
    required?: boolean
    /**
     * Lowest allowed value. From 0 up, a minus sign can't be typed.
     */
    min?: number
    /**
     * Highest allowed value
     */
    max?: number
    /**
     * How much the arrow keys add or take away, a whole number also stops a decimal point from being typed
     */
    step?: number
    /**
     * Text shown while the field is empty
     */
    placeholder?: string
    /**
     * Centers the text in the field
     */
    centered?: boolean
    /**
     * Centers the label above the field
     */
    centeredLabel?: boolean
    /**
     * Text shown inside the field on the right, like a unit
     */
    suffix?: string
    /**
     * Text shown inside the field on the left, like a sign
     */
    prefix?: string
    /**
     * Where the validation message shows: under the field, or over the page while the field has focus
     */
    validationPosition?: 'inline' | 'floating'
    /**
     * Height of the field, `sm` for dense panels
     */
    size?: 'sm' | 'md'
  }
>()

const modelValue = defineModel<number | null>({ required: true })

const slots = defineSlots<{
  /**
   * Replaces the label text
   */
  label?(): unknown
}>()

defineExpose({
  get isValid() {
    return isValid.value
  }
})

const BORDER_CLASSES = {
  default: 'border-line focus:not-read-only:border-accent',
  error: 'border-danger',
  warning: 'border-warning'
}

const id = useId()

const descriptionId = computed(() => (props.description ? `${id}-description` : undefined))

const inputElement = useTemplateRef('input-ref')

const focused = ref(false)

// Can hold a number in progress such as `-` or `1.`
const typedText = ref(formatValue(modelValue.value))

const { validationVisible, validationResult, isValid } = useValidation(modelValue, props, createDefaultNumberValidator(props))

const text = computed({
  get: () => typedText.value,
  set: (value) => {
    typedText.value = value
    modelValue.value = parseValue(value)
  }
})

const allowsDecimals = computed(() => props.step === undefined || !Number.isInteger(props.step))

const stepDecimals = computed(() => String(props.step ?? 1).split('.')[1]?.length ?? 0)

watch(modelValue, (value) => {
  if (parseValue(typedText.value) !== value) {
    typedText.value = formatValue(value)
  }
})

function formatValue(value: number | null) {
  return value === null ? '' : String(value)
}

function parseValue(value: string) {
  const number = Number(value)

  return value.trim() === '' || !Number.isFinite(number) ? null : number
}

function clamp(value: number) {
  return Math.min(Math.max(value, props.min ?? -Infinity), props.max ?? Infinity)
}

function clampValue() {
  const value = parseValue(text.value)

  if (value !== null) {
    text.value = formatValue(clamp(value))
  }
}

function stepValue(direction: 1 | -1) {
  const value = (modelValue.value ?? props.min ?? 0) + direction * (props.step ?? 1)

  text.value = formatValue(clamp(Number(value.toFixed(stepDecimals.value))))
}

function canType(key: string, position: number | null) {
  if (key >= '0' && key <= '9') {
    return true
  } else if (key === '-') {
    return (props.min === undefined || props.min < 0) && position === 0 && !text.value.includes('-')
  } else if (key === '.') {
    return allowsDecimals.value && !text.value.includes('.')
  }

  return false
}

function handleKeydown(event: KeyboardEvent) {
  validationVisible.value = true

  if (event.ctrlKey || event.altKey || event.metaKey || !(event.currentTarget instanceof HTMLInputElement) || event.currentTarget.readOnly) return

  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault()

    stepValue(event.key === 'ArrowUp' ? 1 : -1)
  } else if (event.key === ',' && canType('.', event.currentTarget.selectionStart)) {
    event.preventDefault()

    event.currentTarget.setRangeText('.', event.currentTarget.selectionStart ?? 0, event.currentTarget.selectionEnd ?? 0, 'end')

    text.value = event.currentTarget.value
  } else if (event.key.length === 1 && !canType(event.key, event.currentTarget.selectionStart)) {
    event.preventDefault()
  }
}

function handlePaste(event: ClipboardEvent) {
  event.preventDefault()

  if (event.currentTarget instanceof HTMLInputElement && event.currentTarget.readOnly) return

  validationVisible.value = true

  const pasted = event.clipboardData?.getData('text/plain').replace(/\s/g, '') ?? ''
  const value = parseValue(allowsDecimals.value ? pasted.replace(',', '.') : pasted)

  if (value !== null) {
    text.value = formatValue(allowsDecimals.value ? value : Math.trunc(value))

    clampValue()
  }
}
</script>
