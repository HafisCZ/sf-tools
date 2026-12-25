<template>
  <button type="button" class="group relative block aspect-square w-full cursor-pointer overflow-hidden text-left text-white outline-none">
    <img src="/res/endpoint/tile.webp" alt="" class="absolute inset-0 size-full" />
    <span class="absolute inset-0 bg-[radial-gradient(closest-side,rgb(5_121_160/0.95),rgb(5_121_160/0))] opacity-75" />
    <span class="absolute inset-x-0 top-6 mx-auto size-[118px]">
      <CoatOfArmsRenderer :data="props.coatOfArms" />
    </span>
    <span class="absolute inset-x-0 bottom-0 h-[42%] bg-linear-to-t from-[rgb(9_26_34/0.69)] to-[rgb(9_26_34/0)]" />
    <span class="absolute inset-[3px] rounded border border-line shadow-[0_0_0_1px_rgb(0_0_0/0.35)] group-hover:border-accent group-focus-visible:border-accent" />
    <span class="absolute inset-x-2.5 top-2.5 truncate leading-none font-bold text-[#7fc8e0] uppercase text-shadow-[0_1px_2px_rgb(0_0_0/0.9)]">{{ props.world }}</span>
    <span class="absolute inset-x-2.5 truncate text-base leading-tight font-bold text-shadow-[0_2px_0_rgb(0_0_0/0.6)]" :class="props.members === undefined ? 'bottom-[10px]' : 'bottom-[25px]'">{{ props.name }}</span>
    <span v-if="props.members !== undefined" class="absolute inset-x-2.5 bottom-[10px] truncate text-xs leading-none font-bold text-[#f0c042] uppercase text-shadow-[0_1px_0_rgb(0_0_0/0.6)]">{{ localize(props.members === 1 ? 'members_one' : 'members_many', { count: props.members }) }}</span>
  </button>
</template>

<script setup lang="ts">
import { useLocalize } from '@utils/localization'
import CoatOfArmsRenderer from '~/components/CoatOfArmsRenderer.vue'
import { type CoatOfArmsSource } from '~/playa/coats-of-arms'

defineOptions({
  name: 'GuildTile'
})

const props = defineProps<{
  /**
   * Guild whose coat of arms is shown
   */
  coatOfArms: CoatOfArmsSource
  /**
   * Guild name
   */
  name: string
  /**
   * Number of members, shown under the name; without it the name sits at the bottom
   */
  members?: number
  /**
   * World label shown at the top
   */
  world: string
}>()

const localize = useLocalize('general')
</script>
