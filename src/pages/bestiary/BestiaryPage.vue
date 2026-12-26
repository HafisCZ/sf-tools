<template>
  <Page>
    <template v-if="selected" #nav-left>
      <SFButton variant="ghost" @click="close">
        <SFIcon name="arrow-left" />
        {{ localize('back') }}
      </SFButton>
    </template>

    <div v-if="selected === null" class="flex flex-col gap-8">
      <div v-for="(row, rowIndex) in GROUP_ROWS" :key="rowIndex" class="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-3.5 gap-y-8">
        <section v-for="group in row" :key="group.key" :aria-label="localize(`groups.${group.key}`)" class="flex flex-col gap-3.5">
          <div class="border-b border-line-strong pb-2">
            <SFHeading level="4" class="leading-none">{{ localize(`groups.${group.key}`) }}</SFHeading>
          </div>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3.5">
            <BestiaryDungeonCard v-for="entry in group.dungeons" :key="entry.id" :image="`/res/dungeons/cards/${entry.id}.webp`" :name="getDungeonName(entry)" @select="open({ type: 'dungeon', dungeon: entry })" />
            <BestiaryDungeonCard v-if="group.key === 'class'" image="/res/dungeons/cards/class_portal.webp" :name="localize.global('dungeons.304.name')" @select="open({ type: 'class_world_portal' })" />
            <BestiaryDungeonCard v-if="group.key === 'portal'" image="/res/dungeons/cards/demon_portal.webp" :name="localize.global('dungeons.205.name')" @select="open({ type: 'portal' })" />
          </div>
        </section>
      </div>
      <section :aria-label="localize('groups.expeditions')" class="flex flex-col gap-3.5">
        <div class="border-b border-line-strong pb-2">
          <SFHeading level="4" class="leading-none">{{ localize('groups.expeditions') }}</SFHeading>
        </div>
        <div class="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3.5">
          <BestiaryDungeonCard v-for="entry in EXPEDITIONS" :key="entry.location" :image="`/res/expeditions/${entry.location}.webp`" :name="localize.global(`general.location_${entry.location}`)" @select="open({ type: 'expedition', expedition: entry })" />
        </div>
      </section>
    </div>

    <div v-else class="flex flex-col gap-5">
      <BestiaryHeader :image="image" :world="world" :name="name" :description="description" :conditions="unlock?.conditions" :keys="unlock?.keys" :key-picture="unlock?.keyPicture" @select="open({ type: 'dungeon', dungeon: $event })">
        <SFButton v-if="twin" variant="outline" @click="selected = { type: 'dungeon', dungeon: twin }">{{ localize(groupKey === 'light' ? 'switch_shadow' : 'switch_light') }}</SFButton>
        <div class="w-65 min-w-0 flex-auto">
          <SFInput v-model="search" type="search" :label="localize.global('general.search')" :placeholder="localize('search_placeholder', { name })" />
        </div>
      </BestiaryHeader>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3.5">
        <BestiaryEnemyCard v-for="enemy in enemies" :key="enemy.key" :background="enemy.background ?? background" :monster="enemy.monster" :name="enemy.name" :description="enemy.description" :boss="enemy.boss" :rewards="enemy.rewards" :experience="enemy.experience" @copy="copyEnemy" />
      </div>
    </div>

    <template #footer-left>
      <SFParagraph>
        <span v-html="localize('footer#')" />
      </SFParagraph>
    </template>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFParagraph from '@library/SFParagraph.vue'
import { hasTranslation, useLocalize } from '@utils/localization'
import { copyJson } from '@utils/utils'
import { PlayerModel } from '~/core/models/player'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import { createSimulatorBoss, DUNGEON_DATA, getBossName, getDungeonExperience, getDungeonName, getDungeonTwin, REWARD_GOLD, REWARD_ITEM_EPIC, type Dungeon, type DungeonBossReward, type DungeonClassBoss, type DungeonConditions, type DungeonId, type DungeonKey, type DungeonWorld } from '~/sim/data/dungeons'
import { createPortalBoss, PORTAL_BOSSES } from '~/sim/data/portal'
import BestiaryDungeonCard from './components/BestiaryDungeonCard.vue'
import BestiaryEnemyCard from './components/BestiaryEnemyCard.vue'
import BestiaryHeader from './components/BestiaryHeader.vue'

defineOptions({
  name: 'BestiaryPage'
})

const localize = useLocalize('bestiary')

const WORLDS: (DungeonWorld | 'portal')[] = ['light', 'shadow', 'tower', 'idols', 'twister', 'sandstorm', 'portal', 'class']

const GROUPS = WORLDS.map((world) => ({
  key: world,
  dungeons: DUNGEON_DATA.filter((entry) => entry.world === world).sort((a, b) => a.pos - b.pos)
}))

const GROUP_ROWS = [[GROUPS[0]], [GROUPS[1]], GROUPS.slice(2, 7), [GROUPS[7]]]

const EXPEDITIONS = [
  { location: 1, monsters: [34, 126, 120, 127, 65, 145] },
  { location: 2, monsters: [108, 152, 63, 40, 45, 11] },
  { location: 5, monsters: [76, 8, 13, 20, 109, 155] },
  { location: 7, monsters: [10, 105, 132, 113, 58, 119] },
  { location: 10, monsters: [100, 79, 70, 29, 44, 72] },
  { location: 12, monsters: [138, 124, 54, 88, 85, 157] },
  { location: 14, monsters: [91, 67, 19, 169, 96, 148] },
  { location: 15, monsters: [121, 134, 25, 35, 18, 80] },
  { location: 16, monsters: [14, 162, 111, 1, 22, 104] },
  { location: 19, monsters: [26, 123, 87, 112, 95, 41] },
  { location: 20, monsters: [133, 24, 116, 50, 71, 117] },
  { location: 21, monsters: [142, 74, 83, 32, 5, 4, 115] }
]

type Selection = { type: 'dungeon'; dungeon: Dungeon } | { type: 'expedition'; expedition: (typeof EXPEDITIONS)[number] } | { type: 'class_world_portal' } | { type: 'portal' }

const selected = shallowRef<Selection | null>(null)
const search = ref('')

function open(target: Selection) {
  search.value = ''
  selected.value = target

  window.scrollTo(0, 0)
}

function close() {
  selected.value = null

  window.scrollTo(0, 0)
}

const groupKey = computed(() => {
  const current = selected.value

  switch (current?.type) {
    case 'dungeon':
      return GROUPS.find((group) => group.dungeons.includes(current.dungeon))?.key
    case 'expedition':
      return 'expeditions'
    case 'class_world_portal':
      return 'class'
    case 'portal':
      return 'portal'
    default:
      return undefined
  }
})

const world = computed(() => {
  switch (groupKey.value) {
    case 'light':
    case 'shadow':
    case 'class':
    case 'expeditions':
      return localize(`groups.${groupKey.value}`)
    default:
      return undefined
  }
})

const image = computed(() => {
  const current = selected.value

  switch (current?.type) {
    case 'dungeon':
      return `/res/dungeons/cards/${current.dungeon.id}.webp`
    case 'expedition':
      return `/res/expeditions/${current.expedition.location}.webp`
    case 'class_world_portal':
      return '/res/dungeons/cards/class_portal.webp'
    case 'portal':
      return '/res/dungeons/cards/demon_portal.webp'
    default:
      return undefined
  }
})

const name = computed(() => {
  const current = selected.value

  switch (current?.type) {
    case 'dungeon':
      return getDungeonName(current.dungeon)
    case 'expedition':
      return localize.global(`general.location_${current.expedition.location}`)
    case 'class_world_portal':
      return localize.global('dungeons.304.name')
    case 'portal':
      return localize.global('dungeons.205.name')
    default:
      return ''
  }
})

const BACKGROUNDS: Partial<Record<DungeonId, string>> = {
  easteros: 'easteros',
  school_of_magic: 'academy',
  hemorridor: 'ring',
  nordic_gods: 'nordic',
  mount_olympus: 'greek',
  dark_doppelgangers: 'birthday',
  dragons_hoard: 'dragons',
  house_of_horrors: 'horror',
  league_of_superheroes: 'superheroes',
  dojo_of_childhood_heroes: 'anime',
  monster_grotto: 'giantmonsters',
  city_of_intrigues: 'easteros',
  school_of_magic_express: 'academy',
  ash_mountain: 'ring',
  tower: 'tower',
  warrior_guild: 'guild',
  mage_guild: 'guild',
  scout_guild: 'guild',
  necromancer_guild: 'guild'
}

const background = computed(() => {
  const current = selected.value

  switch (current?.type) {
    case 'dungeon': {
      const dungeon = current.dungeon.world === 'shadow' ? (twin.value ?? current.dungeon) : current.dungeon

      return `/res/monsters/backgrounds/${BACKGROUNDS[dungeon.id] ?? 'general'}.webp`
    }
    case 'expedition':
      return `/res/expeditions/${current.expedition.location}.webp`
    case 'class_world_portal':
      return '/res/monsters/backgrounds/guild.webp'
    default:
      return ''
  }
})

const twin = computed(() => {
  const current = selected.value

  return current?.type === 'dungeon' ? getDungeonTwin(current.dungeon) : undefined
})

const description = computed(() => {
  const current = selected.value

  let key: string

  switch (current?.type) {
    case 'dungeon':
      key = `dungeons.${current.dungeon.intl}.description`
      break
    case 'class_world_portal':
      key = 'dungeons.304.description'
      break
    case 'portal':
      key = 'dungeons.205.description'
      break
    default:
      return undefined
  }

  return hasTranslation(key) ? localize.global(key) : undefined
})

const KEY_PICTURES: Partial<Record<DungeonId, number>> = {
  mines_of_gloria: 2,
  ruins_of_gnark: 3,
  cutthroat_grotto: 4,
  emerald_scale_altar: 5,
  toxic_tree: 6,
  magma_stream: 7,
  frost_blood_temple: 8,
  pyramid_of_madness: 9,
  easteros: 11,
  hemorridor: 17,
  nordic_gods: 19,
  mount_olympus: 22,
  dark_doppelgangers: 23,
  dragons_hoard: 24,
  house_of_horrors: 25,
  league_of_superheroes: 26,
  dojo_of_childhood_heroes: 27,
  monster_grotto: 28,
  pixel_icons: 46,
  server_room: 47,
  hunters_of_the_undead: 48,
  retro_tv_legends: 49,
  meeting_room: 50,
  shadow_mines_of_gloria: 52,
  shadow_ruins_of_gnark: 53,
  shadow_cutthroat_grotto: 54,
  shadow_emerald_scale_altar: 55,
  shadow_toxic_tree: 56,
  shadow_magma_stream: 57,
  shadow_frost_blood_temple: 58,
  shadow_pyramid_of_madness: 59,
  shadow_black_skull_fortress: 60,
  shadow_circus_of_terror: 61,
  shadow_hell: 62,
  shadow_13th_floor: 63,
  shadow_easteros: 64,
  shadow_hemorridor: 67,
  shadow_nordic_gods: 69,
  shadow_mount_olympus: 70,
  shadow_dark_doppelgangers: 71,
  shadow_dragons_hoard: 72,
  shadow_house_of_horrors: 73,
  shadow_league_of_superheroes: 74,
  shadow_dojo_of_childhood_heroes: 75,
  shadow_monster_grotto: 76,
  shadow_pixel_icons: 81,
  shadow_server_room: 82,
  shadow_hunters_of_the_undead: 83,
  shadow_retro_tv_legends: 84,
  shadow_meeting_room: 85,
  mage_guild: 87,
  scout_guild: 88,
  necromancer_guild: 89
}

type Unlock = {
  conditions?: DungeonConditions
  keys?: DungeonKey[]
  keyPicture?: number
}

const PORTAL_UNLOCK: Unlock = {
  conditions: {
    level: 99
  }
}

const CLASS_WORLD_PORTAL_UNLOCK: Unlock = {
  conditions: {
    dungeons: [
      {
        id: 'warrior_guild',
        floor: 10
      },
      {
        id: 'mage_guild',
        floor: 10
      },
      {
        id: 'scout_guild',
        floor: 10
      },
      {
        id: 'necromancer_guild',
        floor: 10
      }
    ]
  },
  keys: ['quest'],
  keyPicture: 90
}

const unlock = computed((): Unlock | undefined => {
  const current = selected.value

  switch (current?.type) {
    case 'dungeon':
      return {
        conditions: current.dungeon.conditions,
        keys: current.dungeon.key,
        keyPicture: KEY_PICTURES[current.dungeon.id]
      }
    case 'class_world_portal':
      return CLASS_WORLD_PORTAL_UNLOCK
    case 'portal':
      return PORTAL_UNLOCK
    default:
      return undefined
  }
})

const CLASS_WORLD_PORTAL: { pos: number; monster: number; rewards: DungeonBossReward[] }[] = [
  { pos: 1, monster: 1420, rewards: [{ type: REWARD_GOLD, amount: 86605155 }, { type: REWARD_ITEM_EPIC }] },
  { pos: 2, monster: 1421, rewards: [{ type: REWARD_GOLD, amount: 87864700 }, { type: REWARD_ITEM_EPIC }] },
  { pos: 3, monster: 1422, rewards: [{ type: REWARD_GOLD, amount: 89152140 }, { type: REWARD_ITEM_EPIC }] },
  { pos: 4, monster: 1423, rewards: [{ type: REWARD_GOLD, amount: 90439580 }, { type: REWARD_ITEM_EPIC }] }
]

const enemies = computed(() => {
  const current = selected.value
  const query = search.value.trim().toLowerCase()

  let list: { key: number; monster: number; name: string; description?: string; boss?: DungeonClassBoss; rewards?: DungeonBossReward[]; experience?: number; background?: string }[] = []

  switch (current?.type) {
    case 'dungeon': {
      const dungeon = current.dungeon

      list = Object.values(dungeon.floors)
        .filter((boss): boss is DungeonClassBoss => boss.id !== undefined)
        .map((boss) => {
          const key = `dungeons.${dungeon.intl}.floors.${boss.pos}`
          const rewards = boss.rewards ?? (boss.reward ? [{ type: boss.reward }] : undefined)

          return { key: boss.pos, monster: boss.id, name: getBossName({ dungeon, boss }), description: hasTranslation(key) ? localize.global(key) : undefined, boss, rewards, experience: getDungeonExperience({ dungeon, boss }) }
        })
      break
    }
    case 'expedition':
      list = current.expedition.monsters.map((monster) => ({ key: monster, monster, name: localize.global(`monsters.${monster}`) }))
      break
    case 'class_world_portal':
      list = CLASS_WORLD_PORTAL.map((entry) => {
        const key = `dungeons.304.floors.${entry.pos}`

        return { key: entry.pos, monster: entry.monster, name: localize.global(`monsters.${entry.monster}`), description: hasTranslation(key) ? localize.global(key) : undefined, rewards: entry.rewards }
      })
      break
    case 'portal':
      list = PORTAL_BOSSES.map((boss) => ({ key: boss.pos, monster: boss.id, name: localize.global(`monsters.${boss.id}`), boss, background: `/res/monsters/backgrounds/portal${Math.ceil(boss.pos / 5)}.webp` }))
      break
  }

  return list.filter((enemy) => !query || enemy.name.toLowerCase().includes(query) || enemy.description?.toLowerCase().includes(query))
})

function copyEnemy(boss: DungeonClassBoss) {
  const current = selected.value

  if (current?.type === 'dungeon') {
    void copyJson(createSimulatorBoss({ dungeon: current.dungeon, boss }, new PlayerModel()))
  } else if (current?.type === 'portal') {
    void copyJson(createPortalBoss(PORTAL_BOSSES[boss.pos - 1]))
  }
}
</script>
