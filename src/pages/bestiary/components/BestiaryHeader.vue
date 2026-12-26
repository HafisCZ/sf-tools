<template>
  <div class="flex flex-col overflow-hidden rounded-lg border border-line bg-surface md:flex-row">
    <div class="relative h-42 flex-none md:h-auto md:min-h-48 md:w-65">
      <img :src="props.image" alt="" class="absolute inset-0 size-full object-cover" />
    </div>
    <div class="flex min-w-0 flex-1 flex-col">
      <div class="flex flex-1 flex-wrap items-center gap-x-6 gap-y-4 px-4 py-4 md:px-6">
        <div class="flex min-w-0 flex-[999_1_320px] flex-col gap-0.5">
          <span v-if="props.world" class="text-muted">{{ props.world }}</span>
          <SFHeading level="2">{{ props.name }}</SFHeading>
          <SFParagraph v-if="props.description" type="muted">{{ props.description }}</SFParagraph>
        </div>
        <div class="flex min-w-0 flex-auto flex-wrap items-end gap-3.5">
          <slot />
        </div>
      </div>
      <div v-if="props.conditions || props.keys" class="flex flex-wrap items-center gap-x-10 gap-y-3 bg-tint px-4 py-3 md:px-6">
        <div v-if="props.conditions?.level" class="flex flex-col">
          <span class="text-xs text-muted">{{ localize.global('general.level') }}</span>
          <span class="leading-5 font-bold text-white">{{ props.conditions.level }}</span>
        </div>
        <div v-if="required.length === 1" class="flex min-w-0 items-center gap-3">
          <button type="button" :aria-label="required[0].name" class="flex-none cursor-pointer overflow-hidden rounded outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" @click="emit('select', required[0].dungeon)">
            <img :src="required[0].image" alt="" class="h-10.5 w-14 object-cover" />
          </button>
          <div class="flex min-w-0 flex-col">
            <span class="text-xs text-muted">{{ required[0].state }}</span>
            <span class="leading-5 font-bold text-white">{{ required[0].name }}</span>
          </div>
        </div>
        <div v-else-if="required.length > 1" class="flex flex-col gap-1">
          <span class="text-xs text-muted">{{ localize('unlock.cleared') }}</span>
          <div class="flex flex-wrap gap-1.5">
            <SFTooltip v-for="entry in required" :key="entry.dungeon.id" :content="entry.name">
              <button type="button" :aria-label="entry.name" class="flex-none cursor-pointer overflow-hidden rounded outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" @click="emit('select', entry.dungeon)">
                <img :src="entry.image" alt="" class="h-10.5 w-14 object-cover" />
              </button>
            </SFTooltip>
          </div>
        </div>
        <div v-if="props.keys" class="flex items-center gap-3">
          <img :src="`/res/items/11_${props.keyPicture}_1_1.png`" alt="" class="size-10.5 flex-none object-contain" />
          <div class="flex flex-col">
            <span class="text-xs text-muted">{{ localize('unlock.key') }}</span>
            <span class="leading-5 font-bold text-white">{{ keyPlaces }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { useLocalize } from '@utils/localization'
import { getDungeon, getDungeonName, type Dungeon, type DungeonConditions, type DungeonKey } from '~/sim/data/dungeons'

defineOptions({
  name: 'BestiaryHeader'
})

const props = defineProps<{
  /**
   * Picture on the left
   */
  image?: string
  /**
   * World shown above the name
   */
  world?: string
  /**
   * Name of the dungeon or expedition
   */
  name: string
  /**
   * Text the game shows for the dungeon
   */
  description?: string
  /**
   * What the player needs to unlock the dungeon
   */
  conditions?: DungeonConditions
  /**
   * Places where the key can be found
   */
  keys?: DungeonKey[]
  /**
   * Picture number of the key item
   */
  keyPicture?: number
}>()

const emit = defineEmits<{
  /**
   * Picture of a required dungeon was clicked
   */
  select: [dungeon: Dungeon]
}>()

defineSlots<{
  /**
   * Controls on the right of the name
   */
  default?(): unknown
}>()

const localize = useLocalize('bestiary')

const required = computed(() =>
  (props.conditions?.dungeons ?? []).map((condition) => {
    const dungeon = getDungeon(condition.id)

    let state = localize('unlock.cleared')

    if (condition.floor === 0) {
      state = localize('unlock.unlocked')
    } else if (condition.floor < Object.keys(dungeon.floors).length) {
      state = localize('unlock.floor_cleared', { floor: condition.floor })
    }

    return {
      dungeon,
      state,
      name: getDungeonName(dungeon),
      image: `/res/dungeons/cards/${dungeon.id}.webp`
    }
  })
)

const KEY_PLACES: Record<DungeonKey, string> = {
  quest: 'bestiary.unlock.quests',
  gem_mine: 'general.location_201',
  weapon_shop: 'general.location_202',
  magic_shop: 'general.location_203'
}

const keyPlaces = computed(() => props.keys?.map((key) => localize.global(KEY_PLACES[key])).join(', '))
</script>
