<template>
  <article class="grid grid-rows-subgrid gap-0 overflow-hidden rounded-lg border border-line bg-surface" :class="rowSpan">
    <div class="relative aspect-[4/3] bg-dialog bg-cover bg-center" :style="{ backgroundImage: `url(${props.background})` }">
      <div class="absolute inset-0 bg-line backdrop-blur-sm mask-exclude mask-center mask-no-repeat [mask-image:linear-gradient(#000_0_0),linear-gradient(#000_0_0)] [mask-size:100%_100%,calc(69%_-_4px)_calc(92%_-_4px)]" />
      <img :src="`/res/monsters/${props.monster}.webp`" alt="" loading="lazy" class="absolute top-[4%] left-1/2 h-[92%] -translate-x-1/2 rounded-md border-2 border-line object-contain" />
      <span v-if="props.boss" class="absolute top-2 left-2 min-w-6 rounded bg-dialog/85 px-1.5 py-0.5 text-center text-xs font-bold">{{ props.boss.pos }}</span>
      <div v-if="props.boss" class="absolute top-2 right-2 rounded bg-dialog/85">
        <SFTooltip :content="localize.global('general.copy_simulator')">
          <SFButton variant="ghost" size="sm" icon :aria-label="localize.global('general.copy_simulator')" @click="copy">
            <SFIcon :name="copied ? 'check' : 'copy'" />
          </SFButton>
        </SFTooltip>
      </div>
    </div>
    <div class="flex flex-col gap-0.5 bg-dialog/85 px-3 pt-2 pb-2.5 [contain-intrinsic-size:auto_140px] [content-visibility:auto]">
      <span class="text-base leading-5 font-bold text-white">{{ props.name }}</span>
      <span v-if="props.description" class="text-xs leading-snug text-body">{{ props.description }}</span>
    </div>
    <div v-if="props.rewards || props.experience" class="row-start-3 flex items-center gap-3 border-y border-line bg-black/25 px-3.5 py-2">
      <div v-for="(reward, index) in props.rewards" :key="reward.type" class="flex min-w-0 items-center gap-2" :class="{ 'ml-auto flex-row-reverse': index > 0 }">
        <img :src="`/res/rewards/${reward.type === REWARD_ITEM_EPIC_UNIVERSAL ? REWARD_ITEM_EPIC : reward.type}.webp`" :alt="reward.amount === undefined ? '' : localize(`rewards.${reward.type}`)" class="size-[22px] flex-none object-contain" />
        <span v-if="reward.amount !== undefined" class="truncate leading-5 font-bold">{{ formatSpacedNumber(reward.amount) }}</span>
        <div v-else class="flex min-w-0 flex-col">
          <span class="truncate leading-5 font-bold">{{ localize(`rewards.${reward.type}`) }}</span>
          <span v-if="reward.type === REWARD_ITEM_EPIC_UNIVERSAL" class="text-xs leading-4 text-muted">{{ localize('rewards.any_class') }}</span>
        </div>
      </div>
      <span v-if="props.experience" class="ml-auto flex items-center gap-1.5 font-bold whitespace-nowrap">
        {{ formatSpacedNumber(props.experience) }}
        <img src="/res/rewards/xp.webp" :alt="localize('experience')" class="h-[13px]" />
      </span>
    </div>
    <div v-if="props.boss" class="flex flex-col gap-2.5 px-3.5 pt-3 pb-3.5 [contain-intrinsic-size:auto_330px] [content-visibility:auto]" :class="hasRewards ? 'row-start-4' : 'row-start-3'">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <img :src="getClassImageUrl(props.boss.class)" alt="" class="size-[22px] object-contain" />
          <span>{{ localize.global(`general.class${props.boss.class}`) }}</span>
        </div>
        <span>{{ localize.global('general.level_value', { level: props.boss.level }) }}</span>
      </div>
      <div>
        <div v-for="row in rows" :key="row.label" class="flex gap-2 border-t border-line py-1 leading-5">
          <span class="flex-1">{{ row.label }}</span>
          <span class="text-right whitespace-nowrap">{{ row.value }}</span>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { formatSpacedNumber } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { getClassImageUrl } from '@utils/utils'
import { REWARD_ITEM_EPIC, REWARD_ITEM_EPIC_UNIVERSAL, type DungeonBossReward, type DungeonClassBoss } from '~/sim/data/dungeons'
import { RUNE_FIRE_DAMAGE } from '~/sim/workers/base'

defineOptions({
  name: 'BestiaryEnemyCard'
})

const props = defineProps<{
  /**
   * Picture behind the enemy
   */
  background: string
  /**
   * Monster whose picture the card shows
   */
  monster: number
  /**
   * Enemy name
   */
  name: string
  /**
   * Text the game shows before the floor's fight
   */
  description?: string
  /**
   * Floor whose number and stats the card shows, without it the card is only the picture and name
   */
  boss?: DungeonClassBoss
  /**
   * Floor armor, the stored value or the one the sim generates from class and level
   */
  armor?: number
  /**
   * Rewards for beating the enemy, shown with their amount when it has one
   */
  rewards?: DungeonBossReward[]
  /**
   * XP the floor gives
   */
  experience?: number
}>()

const emit = defineEmits<{
  /**
   * Copy button pressed, with the floor whose stats to copy
   */
  copy: [boss: DungeonClassBoss]
}>()

const localize = useLocalize('bestiary')

const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

function copy() {
  const boss = props.boss
  if (boss === undefined) return

  emit('copy', boss)

  copied.value = true

  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => {
    copied.value = false
  }, 1000)
}

// An empty grid row would still take half of the grid's row gap
const hasRewards = computed(() => Boolean(props.rewards || props.experience))

const rowSpan = computed(() => {
  if (props.boss) {
    return hasRewards.value ? 'row-span-4' : 'row-span-3'
  }

  return hasRewards.value ? 'row-span-3' : 'row-span-2'
})

const rows = computed(() => {
  const boss = props.boss

  if (boss === undefined) {
    return []
  }

  const list = [
    { label: localize.global('general.attribute1'), value: formatSpacedNumber(boss.str) },
    { label: localize.global('general.attribute2'), value: formatSpacedNumber(boss.dex) },
    { label: localize.global('general.attribute3'), value: formatSpacedNumber(boss.int) },
    { label: localize.global('general.attribute4'), value: formatSpacedNumber(boss.con) },
    { label: localize.global('general.attribute5'), value: formatSpacedNumber(boss.lck) },
    { label: localize.global('general.health'), value: formatSpacedNumber(boss.health) },
    { label: localize('weapon_range'), value: `${formatSpacedNumber(boss.min)}-${formatSpacedNumber(boss.max)}` }
  ]

  if (props.armor) {
    list.push({ label: localize.global('general.item3'), value: formatSpacedNumber(props.armor) })
  }

  if (boss.block) {
    list.push({ label: localize.global('general.defense3'), value: `${boss.block}%` })
  }

  const runes = boss.runes

  if (runes) {
    list.push({ label: localize.global(`general.rune${10 + runes.type - RUNE_FIRE_DAMAGE}`), value: `${runes.damage}%` })

    runes.res?.forEach((resistance, index) => {
      if (resistance) {
        list.push({ label: localize.global(`general.rune${6 + index}`), value: `${resistance}%` })
      }
    })
  }

  return list
})
</script>
