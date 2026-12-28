<template>
  <div ref="container-ref" class="flex" @mouseenter="show" @mouseleave="hide" @focusin="showFocused" @focusout="hide">
    <SFButton class="border-line! p-0!" :class="SIZE_CLASSES[props.size].button" :aria-label="localize.global('index.rune_bonuses.title')">
      <img src="/res/rune1.png" alt="" :class="SIZE_CLASSES[props.size].image" />
    </SFButton>
    <Teleport to="body">
      <SFDropdownMenu v-if="open && position" :anchor="position" :width="356" float="left" position="bottom" class="pointer-events-none p-0!">
        <div class="grid grid-cols-2 gap-px bg-line whitespace-nowrap">
          <div v-for="tile in tiles" :key="tile.key" class="flex min-w-0 items-center gap-1.75 bg-[#17181a] py-2.5 pr-2.25 pl-1">
            <div class="relative size-11.5 shrink-0">
              <img v-for="(icon, index) in tile.icons" :key="icon" :src="`/res/rune${icon}.png`" alt="" class="absolute" :class="tile.icons.length > 1 ? PILE_CLASSES[index] : 'inset-0 size-11.5'" />
            </div>
            <div class="min-w-0 flex-1 text-xs leading-4.25">
              <div class="mb-0.75 text-[13px] font-bold text-white">{{ tile.label }}</div>
              <div class="flex justify-between">
                <span class="text-white/55">{{ localize('normal') }}</span>
                {{ tile.normal }}
              </div>
              <div class="flex justify-between">
                <span class="text-white/55">{{ localize('epic') }}</span>
                {{ tile.epic }}
              </div>
            </div>
          </div>
        </div>
      </SFDropdownMenu>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import { useLocalize } from '@utils/localization'
import { useAnimationFramePosition } from '@utils/position'
import { formatRuneValue, getRuneRange, RUNE_POWER_MAX, RUNE_POWER_MIN, RUNE_TYPES, type RuneKey } from '~/playa/runes'

defineOptions({
  name: 'RuneRanges'
})

const props = defineProps<{
  /**
   * Number of runes the ranges are calculated for
   */
  runes: number
  /**
   * Height of the button, `md` is as tall as an input
   */
  size: 'md' | 'lg'
}>()

const SIZE_CLASSES = {
  md: {
    button: 'size-9.5',
    image: 'size-9'
  },
  lg: {
    button: 'size-11',
    image: 'size-10.5'
  }
}

const PILE_CLASSES = ['size-7.5 left-1.75 -top-0.75', 'size-7.5 -left-1.5 top-4', 'size-7.5 left-4.75 top-4']

const localize = useLocalize('rune_bonuses')

const open = ref(false)

const containerElement = useTemplateRef('container-ref')

const position = useAnimationFramePosition(open, () => containerElement.value?.getBoundingClientRect())

const power = computed(() => Math.min(RUNE_POWER_MAX, Number(props.runes.toExponential().split('e')[1])))

const tiles = computed(() =>
  RUNE_TYPES.map((type) => ({
    key: type.key,
    label: localize.global(type.label),
    icons: type.icons,
    normal: formatRange(type.key, false),
    epic: formatRange(type.key, true)
  }))
)

function formatRange(key: RuneKey, epic: boolean) {
  if (power.value < RUNE_POWER_MIN) return '-'

  const range = getRuneRange(key, power.value, epic)

  return `${formatRuneValue(key, range.min)} - ${formatRuneValue(key, range.max)}`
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
