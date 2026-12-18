<template>
  <div class="flex flex-col gap-3">
    <div
      role="slider"
      tabindex="0"
      :aria-label="localize('area')"
      :aria-valuetext="localize('area_value', { saturation: Math.round(hsv.saturation * 100), brightness: Math.round(hsv.brightness * 100) })"
      class="relative h-37.5 cursor-crosshair touch-none rounded outline-none focus-visible:outline-2 focus-visible:outline-accent"
      :style="{ background: `linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, ${hueColor})` }"
      @pointerdown="startDrag($event, moveArea)"
      @keydown="stepArea"
    >
      <span class="pointer-events-none absolute size-3 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]" :style="{ left: `${hsv.saturation * 100}%`, top: `${(1 - hsv.brightness) * 100}%` }" />
    </div>
    <div
      role="slider"
      tabindex="0"
      :aria-label="localize('hue')"
      aria-valuemin="0"
      aria-valuemax="360"
      :aria-valuenow="Math.round(hsv.hue)"
      class="relative mx-2 h-3 cursor-pointer touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      style="background: linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)"
      @pointerdown="startDrag($event, moveHue)"
      @keydown="stepHue"
    >
      <span class="pointer-events-none absolute top-1/2 size-4.5 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]" :style="{ left: `${(hsv.hue / 360) * 100}%`, background: hueColor }" />
    </div>
    <div class="flex gap-2">
      <span class="size-9.5 shrink-0 rounded-md border border-line" :style="{ background: modelValue ?? 'transparent' }" />
      <div class="relative min-w-0 flex-1">
        <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-faint" aria-hidden="true">#</span>
        <SFInput v-model="hexDigits" :aria-label="localize('hex')" class="pl-[calc(0.75rem+1ch)]! font-mono" @change="applyHex" @keydown.enter="applyHex" />
      </div>
    </div>
    <div class="grid grid-cols-8 gap-1.5">
      <button
        v-for="swatch in SWATCHES"
        :key="swatch"
        type="button"
        :aria-label="swatch"
        class="h-6 cursor-pointer rounded border outline-none focus-visible:outline-2 focus-visible:outline-accent"
        :class="swatch === modelValue ? 'border-2 border-accent' : 'border-white/25'"
        :style="{ background: swatch }"
        @click="setColor(swatch)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { parseColor } from '@utils/colors'
import { useLocalize } from '@utils/localization'
import { clamp } from '@utils/utils'
import SFInput from './SFInput.vue'

defineOptions({
  name: 'SFColorPicker'
})

const modelValue = defineModel<string | null>({ required: true })

const localize = useLocalize('color_picker')

const SWATCHES = ['#141414', '#1b1c1d', '#2b2b2b', '#ffffff', '#d7deea', '#000000', '#0f1522', '#18202f', '#00c851', '#ffbb33', '#ff3547', '#ffa500', '#1874cd', '#9932cc', '#35603f', '#6e3a3a']

const hsv = ref(toHsv(modelValue.value))
const hexText = ref(getHexDigits(modelValue.value))

const hexDigits = computed({
  get: () => hexText.value,
  set: (value: string) => {
    hexText.value = value.replace(/#/g, '')

    if (/^[\da-f]{6}$/i.test(hexText.value.trim())) {
      applyHex()
    }
  }
})

const hueColor = computed(() => toHex(hsv.value.hue, 1, 1))

// The picker keeps its own hue and saturation, a grey or black color would lose them
watch(modelValue, (value) => {
  if (value !== toHex(hsv.value.hue, hsv.value.saturation, hsv.value.brightness)) {
    hsv.value = toHsv(value)
  }

  hexText.value = getHexDigits(value)
})

function getHexDigits(value: string | null) {
  return value ? (parseColor(value)?.slice(1, 7) ?? '') : ''
}

function setColor(value: string | null) {
  modelValue.value = value
}

function setHsv(hue: number, saturation: number, brightness: number) {
  hsv.value = {
    hue: clamp(hue, 0, 360),
    saturation: clamp(saturation, 0, 1),
    brightness: clamp(brightness, 0, 1)
  }

  modelValue.value = toHex(hsv.value.hue, hsv.value.saturation, hsv.value.brightness)
}

function applyHex() {
  const color = parseColor(`#${hexText.value.trim()}`)

  if (color) {
    setColor(color.slice(0, 7))
  }
}

function startDrag(event: PointerEvent, move: (element: HTMLElement, x: number, y: number) => void) {
  const element = event.currentTarget as HTMLElement

  element.setPointerCapture(event.pointerId)
  element.focus()
  move(element, event.clientX, event.clientY)

  const follow = (moveEvent: PointerEvent) => move(element, moveEvent.clientX, moveEvent.clientY)
  const stop = () => {
    element.removeEventListener('pointermove', follow)
    element.removeEventListener('pointerup', stop)
  }

  element.addEventListener('pointermove', follow)
  element.addEventListener('pointerup', stop)
}

function moveArea(element: HTMLElement, x: number, y: number) {
  const area = element.getBoundingClientRect()

  setHsv(hsv.value.hue, (x - area.left) / area.width, 1 - (y - area.top) / area.height)
}

function moveHue(element: HTMLElement, x: number) {
  const area = element.getBoundingClientRect()

  setHsv(((x - area.left) / area.width) * 360, hsv.value.saturation, hsv.value.brightness)
}

// Arrow keys are handled here so the menu around the picker doesn't move focus with them
function stepArea(event: KeyboardEvent) {
  const step = event.shiftKey ? 0.1 : 0.02
  const changes: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowDown: [0, -step],
    ArrowUp: [0, step]
  }

  const change = changes[event.key]
  if (!change) return

  event.preventDefault()
  event.stopPropagation()

  setHsv(hsv.value.hue, hsv.value.saturation + change[0], hsv.value.brightness + change[1])
}

function stepHue(event: KeyboardEvent) {
  const step = event.shiftKey ? 15 : 3
  const changes: Record<string, number> = {
    ArrowLeft: -step,
    ArrowDown: -step,
    ArrowRight: step,
    ArrowUp: step,
    Home: -360,
    End: 360
  }

  const change = changes[event.key]
  if (change === undefined) return

  event.preventDefault()
  event.stopPropagation()

  setHsv(hsv.value.hue + change, hsv.value.saturation, hsv.value.brightness)
}

function toHsv(value: string | null) {
  const color = value ? parseColor(value) : ''
  if (!color) {
    return {
      hue: 0,
      saturation: 0,
      brightness: 0
    }
  }

  const red = parseInt(color.slice(1, 3), 16) / 255
  const green = parseInt(color.slice(3, 5), 16) / 255
  const blue = parseInt(color.slice(5, 7), 16) / 255
  const maximum = Math.max(red, green, blue)
  const delta = maximum - Math.min(red, green, blue)

  let hue = 0

  if (delta > 0) {
    if (maximum === red) {
      hue = ((green - blue) / delta + 6) % 6
    } else if (maximum === green) {
      hue = (blue - red) / delta + 2
    } else {
      hue = (red - green) / delta + 4
    }
  }

  return {
    hue: hue * 60,
    saturation: maximum === 0 ? 0 : delta / maximum,
    brightness: maximum
  }
}

function toHex(hue: number, saturation: number, brightness: number) {
  const channel = (offset: number) => {
    const position = (offset + hue / 60) % 6
    const value = brightness - brightness * saturation * Math.max(0, Math.min(position, 4 - position, 1))

    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0')
  }

  return `#${channel(5)}${channel(3)}${channel(1)}`
}
</script>
