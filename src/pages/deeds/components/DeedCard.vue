<template>
  <li class="flex flex-col overflow-hidden rounded-lg bg-surface">
    <div class="flex justify-center gap-1 border-b-3 border-surface-hover bg-black/20 pt-4 pb-2">
      <div v-for="tier in 3" :key="tier" class="flex w-23 flex-col items-center gap-1.5">
        <img :src="`/res/deeds/trophies/${(props.deed.Id - 1) * 3 + tier}.webp`" :alt="localize.global(TROPHY_NAMES[tier - 1])" loading="lazy" width="92" height="124" class="h-31 w-23" :class="{ 'opacity-65 brightness-60 grayscale': tier > props.deed.Unlocked }" />
        <span class="text-xs whitespace-nowrap tabular-nums" :class="tier > props.deed.Unlocked ? 'text-muted' : TEXT_CLASSES[tier - 1]">{{ formatValue(DEED_REQUIREMENTS[props.deed.Id][tier - 1]) }}</span>
      </div>
    </div>
    <div class="flex flex-1 flex-col px-4 pt-3 pb-3.5">
      <SFHeading level="4" class="text-base! leading-5">{{ localize.global(`general.deed_${props.deed.Id}`) }}</SFHeading>
      <p class="mt-1 mb-3 text-[13px] leading-[18px] text-muted">{{ localize.global(`general.deed_${props.deed.Id}_description`) }}</p>
      <div class="mt-auto flex justify-between gap-2.5 text-[13px] leading-[18px] whitespace-nowrap">
        <span class="font-bold" :class="TEXT_CLASSES[colorIndex]">{{ completed ? localize('completed') : localize.global(TROPHY_NAMES[props.deed.Unlocked]) }}</span>
        <span class="tabular-nums">
          <b>{{ formatValue(completed ? props.total : props.deed.Count) }}</b>
          <span v-if="!completed" class="text-muted"> / {{ formatValue(DEED_REQUIREMENTS[props.deed.Id][props.deed.Unlocked]) }}</span>
        </span>
      </div>
      <div class="mt-2 h-[5px] overflow-hidden rounded-full bg-tint-strong" role="progressbar" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.floor(props.percent)">
        <div class="h-full" :class="BAR_CLASSES[colorIndex]" :style="{ width: `${props.percent}%` }" />
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import { formatSpacedNumber } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { type PlayerDeed } from '~/core/models/player'
import { DEED_REQUIREMENTS } from '~/playa/deeds'

defineOptions({
  name: 'DeedCard'
})

const props = defineProps<{
  /**
   * Deed with its unlocked trophies and the count towards the next one
   */
  deed: PlayerDeed
  /**
   * Total since the start, shown once all three trophies are unlocked
   */
  total: number
  /**
   * How far along the next trophy is, from 0 to 100
   */
  percent: number
}>()

const TROPHY_NAMES = ['general.trophy_bronze', 'general.trophy_silver', 'general.trophy_gold']
const TEXT_CLASSES = ['text-[#c98a58]', 'text-[#b8c4cc]', 'text-[#e8b931]']
const BAR_CLASSES = ['bg-[#c98a58]', 'bg-[#b8c4cc]', 'bg-[#e8b931]']

const localize = useLocalize('deeds')

const completed = computed(() => props.deed.Unlocked === 3)

const colorIndex = computed(() => Math.min(props.deed.Unlocked, 2))

function formatValue(value: number) {
  const unit = props.deed.Id === 28 ? '%' : ''

  return `${formatSpacedNumber(Math.floor(value))}${unit}`
}
</script>
