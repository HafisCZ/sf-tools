<template>
  <Page width="1280px">
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <StatisticsIntegration v-if="!synchronization.isActive" type="players" :profile="SELF_PROFILE_WITH_GROUP" :scope="() => DatabaseManager.getLatestPlayers(true)" @select="fillFromPlayer" />
      <span class="mx-1.5 h-5 w-px bg-tint-strong max-md:hidden" />
      <SFTabs v-model="tab" :options="tabOptions" class="max-md:hidden!" />
    </template>

    <div class="fixed inset-0 -z-10 bg-[url(/res/backgrounds/tavern.webp)] bg-cover bg-top" />

    <SFSelect v-model="tab" :options="tabOptions" class="mb-3.5 md:hidden" />

    <div v-if="tab === 'gold_experience'" role="tabpanel" class="grid items-start gap-3.5 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-5">
      <GlassPane class="px-4 py-3 lg:sticky lg:top-[70px] lg:max-h-[calc(100dvh-90px)] lg:overflow-y-auto">
        <div class="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <SFNumber v-model="level" size="sm" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <SFButton variant="ghost" size="sm" class="self-end justify-self-end lg:hidden" :aria-expanded="expanded" @click="expanded = !expanded">
            {{ expanded ? localize('values.less') : localize('values.all') }}
            <SFIcon name="chevron-down" :class="{ 'rotate-180': expanded }" />
          </SFButton>
          <div :class="{ 'max-lg:hidden': !expanded }">
            <SFNumber v-model="enemyLevel" size="sm" :label="localize('values.enemy_level')" :min="1" :max="999" :step="1" />
          </div>
          <div :class="{ 'max-lg:hidden': !expanded }">
            <SFNumber v-model="book" size="sm" :label="localize.global('general.item13')" suffix="%" :min="0" :max="100" :step="1" />
          </div>
          <div :class="{ 'max-lg:hidden': !expanded }">
            <SFNumber v-model="tower" size="sm" :label="localize.global('general.tower')" suffix="%" :min="0" :max="100" :step="1" />
          </div>
        </div>
        <div :class="{ 'max-lg:hidden': !expanded }">
          <div class="mt-3 border-t border-white/8 pt-2.5">
            <SFHeading level="5" class="pb-2">{{ localize('expeditions.title') }}</SFHeading>
            <div class="grid grid-cols-[minmax(0,1fr)_68px_68px] gap-3">
              <SFSelect v-model="mount" size="sm" :label="localize('expeditions.mount.title')" :options="mountOptions" />
              <SFNumber v-model="thirst" size="sm" :label="localize('expeditions.thirst')" :min="1" :max="100" :step="1" />
              <SFNumber v-model="stars" size="sm" :label="localize('expeditions.stars')" :min="0" :max="3" :step="1" />
            </div>
          </div>
          <div v-for="group in fieldGroups" :key="group.title" class="mt-3 border-t border-white/8 pt-2.5">
            <SFHeading level="5" class="pb-2">{{ group.title }}</SFHeading>
            <div class="grid gap-x-3 gap-y-2.5" :class="group.fields.length === 3 ? 'grid-cols-3' : 'grid-cols-2'">
              <SFNumber v-for="field in group.fields" :key="field.label" v-model="field.model.value" size="sm" :label="field.label" :suffix="field.suffix" :min="field.min" :max="field.max" :step="1" />
            </div>
          </div>
          <div class="mt-3 border-t border-white/8 pt-2.5">
            <SFHeading level="5" class="pb-2">{{ localize('values.enchantments') }}</SFHeading>
            <div class="flex flex-col gap-2">
              <SFCheckbox v-model="goldScroll" :label="localize.global('general.enchantment_gold')" />
              <SFCheckbox v-model="experienceScroll" :label="localize.global('general.enchantment_experience')" />
              <SFCheckbox v-model="arcaneMagnet" :label="localize.global('general.enchantment_arcane')" />
            </div>
          </div>
          <div class="mt-3 border-t border-white/8 pt-2.5">
            <SFHeading level="5" class="pb-2">{{ localize.global('index.events.title') }}</SFHeading>
            <div class="flex flex-wrap justify-between gap-y-2">
              <SFCheckbox v-model="goldEvent" :label="localize.global('general.gold')" />
              <SFCheckbox v-model="experienceEvent" :label="localize.global('general.rune4')" />
              <SFCheckbox v-model="fortressEvent" :label="localize('tabs.fortress')" />
              <SFCheckbox v-model="forgeEvent" :label="localize('rewards.event_forge')" />
            </div>
          </div>
        </div>
      </GlassPane>

      <div class="grid items-start gap-3.5 md:grid-cols-2 lg:gap-5">
        <div class="flex min-w-0 flex-col gap-3.5 lg:gap-5">
          <ResultTable :title="localize('titles.everyday')" :columns="goldExperienceColumns" :rows="everydayRows" />
          <ResultTable :title="localize('titles.calendar')" :columns="calendarColumns" :rows="calendarRows" />
          <ResultTable :title="localize('expeditions.title')" :columns="goldExperienceColumns" :rows="expeditionRows" />
          <ResultTable :title="localize('quests.title')" :columns="goldExperienceColumns" :rows="questRows" />
          <ResultTable :title="localize('titles.enemies')" :columns="enemyColumns" :rows="enemyRows" />
        </div>

        <div class="flex min-w-0 flex-col gap-3.5 lg:gap-5">
          <ResultTable :title="localize('titles.dice')" :columns="diceColumns" :rows="diceRows" />
          <ResultTable :title="localize.global('general.item19')" :rows="wheelRows" />
          <ResultTable :title="localize('titles.production')" :columns="productionResultColumns" :rows="productionRows" />
          <ResultTable :title="localize('titles.gems')" :columns="gemColumns" :rows="gemRows" />
          <ResultTable :title="localize('titles.prices')" :columns="priceColumns" :rows="priceRows" />
        </div>
      </div>
    </div>

    <div v-else-if="tab === 'fortress' || tab === 'underworld'" role="tabpanel" class="grid items-start gap-3.5 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-5">
      <GlassPane class="p-4 max-lg:p-3 lg:sticky lg:top-[70px]">
        <div class="grid grid-cols-2 gap-3">
          <SFNumber v-model="level" size="sm" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <SFNumber v-model="quartersLevel" size="sm" :label="localize.global('general.buildings.fortress2')" :min="0" :max="15" :step="1" />
        </div>
        <div class="-mx-2 mt-3.5 border-t border-white/8 pt-2 max-lg:hidden">
          <button
            v-for="(table, index) in buildingTables"
            :key="table.title"
            type="button"
            class="flex w-full cursor-pointer items-center gap-3 rounded-sm px-2 py-1 text-left font-bold outline-none hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-accent"
            :class="index === building ? 'bg-white/8 text-accent' : 'text-white/75'"
            :aria-pressed="index === building"
            @click="building = index"
          >
            <img :src="table.image" alt="" class="h-9 w-11 object-contain" />
            {{ table.title }}
          </button>
        </div>
        <SFSelect v-model="building" class="mt-3 lg:hidden" :label="localize.global('idle.table.building')" :options="buildingOptions" />
      </GlassPane>
      <BuildingTable :title="buildingTables[building].title" :columns="buildingTables[building].columns" :rows="buildingTables[building].rows" />
    </div>

    <div v-else-if="tab === 'items'" role="tabpanel" class="grid items-start gap-3.5 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-5">
      <GlassPane class="p-4 lg:sticky lg:top-[70px]">
        <div class="flex flex-col gap-2.5">
          <SFSelect v-model="classId" size="sm" :label="localize.global('general.class')" :options="classOptions" />
          <SFNumber v-model="level" size="sm" :label="localize.global('general.level')" :min="1" :max="999" :step="1" />
          <SFNumber v-model="aura" size="sm" :label="localize.global('stats.player.toilet.aura')" :min="0" :step="1" />
          <SFNumber v-model="qualityRune" size="sm" :label="localize.global('general.rune3')" suffix="%" :min="0" :max="5" :step="1" />
        </div>
        <div class="mt-3.5 flex items-center justify-between border-t border-white/8 pt-3">
          <span class="text-white/75">{{ localize('items.level') }}</span>
          <span v-if="level === null" class="font-bold text-white">-</span>
          <FormulaValue v-else :label="localize('items.level')" :value="String(maximumItemLevel)" :formula="getItemLevelFormula(values.level, values.aura, values.qualityRune)" />
        </div>
      </GlassPane>
      <div class="grid min-w-0 items-start gap-3.5 md:grid-cols-2 lg:gap-5">
        <ResultTable v-for="section in itemSections" :key="section.title" :title="section.title" :images="section.images" :rows="section.rows" />
      </div>
    </div>

    <div v-if="goldTableRows.length" v-show="tab === 'gold_table'" role="tabpanel" class="grid items-start gap-3.5 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-5">
      <GlassPane class="p-4 pt-3.5 lg:sticky lg:top-[70px]">
        <SFHeading level="5" class="mb-3">{{ localize('gold_table.price') }}</SFHeading>
        <SFNumber v-model="priceAttribute" size="sm" :label="localize('calc.attribute')" :min="1" :step="1" />
        <div class="flex items-center gap-2 pt-2.5">
          <img src="/res/rewards/gold.webp" alt="" class="size-5" />
          <span class="mr-auto text-white/75">{{ localize('calc.cost') }}</span>
          <span class="font-bold text-white">{{ priceAt }}</span>
        </div>
        <div class="mt-3.5 grid grid-cols-2 gap-3 border-t border-white/8 pt-3">
          <SFNumber v-model="priceFrom" size="sm" :label="localize('calc.from')" :min="1" :step="1" />
          <SFNumber v-model="priceTo" size="sm" :label="localize('calc.to')" :min="1" :step="1" />
        </div>
        <div class="flex items-center gap-2 pt-2.5">
          <img src="/res/rewards/gold.webp" alt="" class="size-5" />
          <span class="mr-auto text-white/75">{{ localize('calc.cost') }}</span>
          <span class="font-bold text-white">{{ priceBetween }}</span>
        </div>
      </GlassPane>
      <GlassPane>
        <div class="flex flex-wrap items-center gap-2 px-4 pt-3.5 pb-1">
          <SFHeading level="5" class="mr-auto">{{ localize('tabs.gold_table') }}</SFHeading>
          <SFButton size="sm" @click="copyGoldTable(false)">
            <SFIcon name="copy" />
            {{ localize('gold_table.copy') }}
          </SFButton>
          <SFButton size="sm" @click="copyGoldTable(true)">
            <SFIcon name="copy" />
            {{ localize('gold_table.copy_comma') }}
          </SFButton>
        </div>
        <SFTable dense plain class="px-1 pb-2">
          <template #header>
            <SFTableRow>
              <SFTableHeader v-for="(column, index) in goldTableColumns" :key="column" :align="index === 0 ? 'left' : 'right'">
                {{ column }}
              </SFTableHeader>
            </SFTableRow>
          </template>
          <tr v-for="row in goldTableRows" :key="row[0]" class="group/row">
            <td v-for="(cell, index) in row" :key="index" class="border-t border-line px-2 py-1.5 text-right whitespace-nowrap group-first/row:border-t-0 first:text-left first:font-bold first:text-white">{{ cell }}</td>
          </tr>
        </SFTable>
      </GlassPane>
    </div>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import SFTable from '@library/SFTable.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import SFTabs from '@library/SFTabs.vue'
import { type SelectOption } from '@utils/components'
import { formatSpacedNumber } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { copyElement, getClassImageUrl } from '@utils/utils'
import BuildingTable from './components/BuildingTable.vue'
import FormulaValue from './components/FormulaValue.vue'
import ResultTable from './components/ResultTable.vue'
import { getAttributeFormulas, getEquipmentFormulas, getItemLevelFormula, getRewardFormulas } from './formulas'
import { type PlayerModel } from '~/core/models/player'
import { SELF_PROFILE_WITH_GROUP } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import GlassPane from '~/pages/components/GlassPane.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import { ACADEMY, ARCHERY, BARRACKS, buildTime, EXTRACTOR, FORTRESS, GATE, gemTime, GEMMINE, GEMTIME, GLADIATOR_TRAINER, GOBLIN_PIT, GOLD_PIT, HEART, KEEPER, KNIGHTS, MAGES, QUARRY, QUARTERS, SMITHY, TIME_MACHINE, TORTURE_CHAMBER, TREASURY, TROLL_BLOCK, WALL, WOODCUTTER } from '~/playa/buildings'
import { Calculations } from '~/playa/calculations'
import { CLASS_ITEMS, ItemGenerator, Loca } from '~/playa/items'
import { CONFIG } from '~/sim/workers/base'

defineOptions({
  name: 'AttributesPage'
})

type TabName = 'gold_experience' | 'fortress' | 'underworld' | 'items' | 'gold_table'

type BuildingTableData = {
  title: string
  image: `/${string}`
  columns: string[]
  rows: string[][]
}

type CellGenerator = (level: number, ...values: number[]) => string | number

const localize = useLocalize('attributes')

const tab = ref<TabName>('gold_experience')
const expanded = ref(false)
const building = ref(0)

const goldTableRows = shallowRef<string[][]>([])

const level = ref<number | null>(null)
const mount = ref(0)
const book = ref<number | null>(null)
const tower = ref<number | null>(null)
const guildGold = ref<number | null>(null)
const guildExperience = ref<number | null>(null)
const hydra = ref<number | null>(null)
const goldRune = ref<number | null>(null)
const experienceRune = ref<number | null>(null)
const qualityRune = ref<number | null>(null)
const fortress = ref<number | null>(null)
const quartersLevel = ref<number | null>(null)
const gemMine = ref<number | null>(null)
const academy = ref<number | null>(null)
const goldPit = ref<number | null>(null)
const extractor = ref<number | null>(null)
const gate = ref<number | null>(null)
const torture = ref<number | null>(null)
const goldScroll = ref(false)
const experienceScroll = ref(false)
const arcaneMagnet = ref(false)
const goldEvent = ref(false)
const experienceEvent = ref(false)
const fortressEvent = ref(false)
const forgeEvent = ref(false)
const thirst = ref<number | null>(25)
const stars = ref<number | null>(null)
const enemyLevel = ref<number | null>(null)
const classId = ref<CharacterClass>(1)
const aura = ref<number | null>(null)
const priceAttribute = ref<number | null>(null)
const priceFrom = ref<number | null>(null)
const priceTo = ref<number | null>(null)

const gameFields = [level, mount, book, tower, guildGold, guildExperience, hydra, goldRune, experienceRune, qualityRune, fortress, quartersLevel, gemMine, academy, goldPit, extractor, gate, torture, goldScroll, experienceScroll, classId, aura]

const synchronization = useGameSynchronization({
  snapshot: (player) => [player.Identifier, readValues(player)],
  onChange: fillFromPlayer,
  fields: () => gameFields.map((field) => field.value)
})

const tabOptions = computed<SelectOption<TabName>[]>(() => [
  { value: 'gold_experience', label: localize('tabs.gold_exp') },
  { value: 'fortress', label: localize('tabs.fortress') },
  { value: 'underworld', label: localize('tabs.underworld') },
  { value: 'items', label: localize('tabs.items') },
  { value: 'gold_table', label: localize('tabs.gold_table') }
])

const mountOptions = computed<SelectOption<number>[]>(() => [
  { value: 0, label: localize.global('general.none') },
  { value: 1, label: localize('expeditions.mount.pig') },
  { value: 2, label: localize('expeditions.mount.wolf') },
  { value: 3, label: localize('expeditions.mount.raptor') },
  { value: 4, label: localize('expeditions.mount.griffin') }
])

const classOptions = computed<SelectOption<CharacterClass>[]>(() => CONFIG.enabledIds().map((id) => ({ value: id, label: localize.global(`general.class${id}`), image: getClassImageUrl(id) })))

const buildingOptions = computed<SelectOption<number>[]>(() => buildingTables.value.map((table, index) => ({ value: index, label: table.title, image: table.image })))

const fieldGroups = computed(() => [
  {
    title: localize.global('general.guild'),
    fields: [
      { label: localize.global('general.gold'), model: guildGold, min: 0, max: 200, suffix: '%' },
      { label: localize.global('general.rune4'), model: guildExperience, min: 0, max: 200, suffix: '%' },
      { label: localize('experience.hydra'), model: hydra, min: 0, max: 20 }
    ]
  },
  {
    title: localize.global('stats.player.runes.title'),
    fields: [
      { label: localize.global('general.gold'), model: goldRune, min: 0, max: 50, suffix: '%' },
      { label: localize.global('general.rune4'), model: experienceRune, min: 0, max: 10, suffix: '%' },
      { label: localize.global('general.rune3'), model: qualityRune, min: 0, max: 5, suffix: '%' }
    ]
  },
  {
    title: localize('tabs.fortress'),
    fields: [
      { label: localize.global('general.buildings.fortress1'), model: fortress, min: 1, max: 20 },
      { label: localize.global('general.buildings.fortress5'), model: gemMine, min: 1, max: 100 },
      { label: localize.global('general.buildings.fortress6'), model: academy, min: 1, max: 20 }
    ]
  },
  {
    title: localize('tabs.underworld'),
    fields: [
      { label: localize.global('general.buildings.underworld3'), model: goldPit, min: 1, max: 100 },
      { label: localize.global('general.buildings.underworld4'), model: extractor, min: 1, max: 15 },
      { label: localize.global('general.buildings.underworld2'), model: gate, min: 0, max: 15 },
      { label: localize.global('general.buildings.underworld6'), model: torture, min: 0, max: 15 }
    ]
  }
])

const values = computed(() => ({
  level: clamp(level.value ?? 0, 1, 999),
  mount: clamp(mount.value, 0, 4),
  book: clamp(book.value ?? 0, 0, 100),
  tower: clamp(tower.value ?? 0, 0, 100),
  guildGold: clamp(guildGold.value ?? 0, 0, 200),
  guildExperience: clamp(guildExperience.value ?? 0, 0, 200),
  hydra: clamp(hydra.value ?? 0, 0, 20),
  goldRune: clamp(goldRune.value ?? 0, 0, 50),
  experienceRune: clamp(experienceRune.value ?? 0, 0, 10),
  qualityRune: clamp(qualityRune.value ?? 0, 0, 5),
  fortress: clamp(fortress.value ?? 0, 1, 20),
  quarters: clamp(quartersLevel.value ?? 0, 0, 15),
  // The gem value multiplier stops rising at gem mine 14, higher levels are worth the same
  gemMine: clamp(gemMine.value ?? 0, 1, 14),
  academy: clamp(academy.value ?? 0, 1, 20),
  goldPit: clamp(goldPit.value ?? 0, 1, 100),
  extractor: clamp(extractor.value ?? 0, 1, 15),
  gate: clamp(gate.value ?? 0, 0, 15),
  torture: clamp(torture.value ?? 0, 0, 15),
  thirst: clamp(thirst.value ?? 0, 0, 100),
  stars: clamp(stars.value ?? 0, 0, 3),
  enemyLevel: clamp(enemyLevel.value ?? 0, 1, 999),
  aura: Math.max(aura.value ?? 0, 0)
}))

const goldExperienceColumns = computed(() => [
  { label: localize.global('general.gold'), image: '/res/rewards/gold.webp' },
  { label: localize.global('general.rune4'), image: '/res/rewards/xp.webp' }
])

const formulas = computed(() =>
  getRewardFormulas({
    ...values.value,
    woodCapacity: FORTRESS[values.value.fortress - 1][2],
    stoneCapacity: FORTRESS[values.value.fortress - 1][3],
    soulsHourly: EXTRACTOR[values.value.extractor - 1][1],
    goldScroll: goldScroll.value,
    experienceScroll: experienceScroll.value,
    arcaneMagnet: arcaneMagnet.value,
    goldEvent: goldEvent.value,
    experienceEvent: experienceEvent.value,
    fortressEvent: fortressEvent.value,
    forgeEvent: forgeEvent.value
  })
)

const everydayRows = computed(() => {
  const characterLevel = values.value.level
  const multiplier = experienceEvent.value ? 2 : 1
  const task = Calculations.goldTask(characterLevel)

  return blankUnless(level.value !== null, [
    { label: localize('experience.next'), values: [null, formatSpacedNumber(Calculations.experienceNextLevel(characterLevel))] },
    {
      label: localize('experience.base'),
      values: [formatValue(Calculations.goldBase(characterLevel)), formatSpacedNumber(Calculations.experienceBase(characterLevel))],
      formulas: [null, formulas.value.baseExperience]
    },
    {
      label: localize('experience.arena'),
      values: [formatValue(Calculations.goldArena(characterLevel)), formatSpacedNumber(multiplier * Calculations.experienceArena(characterLevel))],
      formulas: [formulas.value.arenaGold, formulas.value.arenaExperience]
    },
    {
      label: localize('gold.guard_hr'),
      values: [formatValue(Calculations.goldGuardDuty(characterLevel, values.value.tower, values.value.guildGold, goldEvent.value)), null],
      formulas: [formulas.value.guardDuty, null]
    },
    {
      label: localize('experience.daily'),
      values: [null, formatSpacedNumber(multiplier * Calculations.experienceSecretMission(characterLevel, values.value.hydra))],
      formulas: [null, formulas.value.dailyMission]
    },
    {
      label: localize('gold.daily_tasks'),
      values: [formatValue(16 * task), formatSpacedNumber(multiplier * Calculations.experienceDailyTask(characterLevel))],
      formulas: [formulas.value.dailyTasksGold, formulas.value.dailyTasksExperience]
    },
    {
      label: localize('experience.guild_fight'),
      values: [null, formatSpacedNumber(Calculations.experienceGuildFight(characterLevel))],
      formulas: [null, formulas.value.guildFight]
    },
    {
      label: localize('experience.habitat'),
      values: [null, formatSpacedNumber(Calculations.experiencePetHabitat(characterLevel))],
      formulas: [null, formulas.value.habitat]
    },
    {
      label: localize('gold.pet_food'),
      values: [formatValue(Calculations.goldPetFood(characterLevel)), null],
      formulas: [formulas.value.petFruit, null]
    },
    {
      label: localize('gold.reward'),
      values: [formatValue(Calculations.goldEnvironmentalReward(characterLevel)), null],
      formulas: [formulas.value.environmentalReward, null]
    },
    {
      label: localize('gold.event_tasks_small'),
      values: [formatValue(8 * task), null],
      formulas: [formulas.value.eventTasksSmall, null]
    },
    {
      label: localize('gold.event_tasks_large'),
      values: [formatValue(32 * task), null],
      formulas: [formulas.value.eventTasksLarge, null]
    }
  ])
})

const calendarColumns = computed(() => [
  { label: localize('calendar.bars'), image: '/res/rewards/gold.webp' },
  { label: localize('calendar.books'), image: '/res/rewards/xp_books.webp' }
])

const calendarRows = computed(() =>
  blankUnless(level.value !== null, [
    {
      label: '1',
      values: [formatValue(Calculations.goldCalendarBar(values.value.level)), formatSpacedNumber(Calculations.experienceCalendar(values.value.level, 0))],
      formulas: [formulas.value.calendarGold[0], formulas.value.calendarExperience[0]]
    },
    {
      label: '2',
      values: [null, formatSpacedNumber(Calculations.experienceCalendar(values.value.level, 1))],
      formulas: [null, formulas.value.calendarExperience[1]]
    },
    {
      label: '3',
      values: [formatValue(Calculations.goldCalendarBars(values.value.level)), formatSpacedNumber(Calculations.experienceCalendar(values.value.level, 2))],
      formulas: [formulas.value.calendarGold[1], formulas.value.calendarExperience[2]]
    }
  ])
)

const expeditionRows = computed(() => {
  const thirstMultiplier = values.value.thirst / 25
  const experienceMultiplier = experienceEvent.value ? 2 : 1

  const experience = thirstMultiplier * experienceMultiplier * Calculations.experienceExpedition(values.value.level, values.value.book, values.value.guildExperience, values.value.experienceRune, experienceScroll.value, values.value.stars, values.value.mount)
  const gold = thirstMultiplier * Calculations.goldExpedition(values.value.level, values.value.tower, values.value.guildGold, values.value.goldRune, goldScroll.value, values.value.mount, goldEvent.value)

  return blankUnless(level.value !== null, [
    {
      label: localize('expeditions.gold_chest'),
      values: [formatValue(gold / 5), null],
      formulas: [formulas.value.expeditionGold[0], null]
    },
    {
      label: localize('expeditions.gold_mid'),
      values: [formatValue(gold / 10), null],
      formulas: [formulas.value.expeditionGold[1], null]
    },
    {
      label: localize('expeditions.gold'),
      values: [formatValue(gold), formatSpacedNumber(experience)],
      formulas: [formulas.value.expeditionGold[2], formulas.value.expeditionExperience]
    }
  ])
})

const questRows = computed(() => {
  const goldMultiplier = goldScroll.value ? 1.1 : 1
  const experienceMultiplier = experienceScroll.value ? 1.1 : 1

  return blankUnless(level.value !== null, [
    {
      label: localize('quests.min'),
      values: [
        formatValue(goldMultiplier * Calculations.goldQuestMin(values.value.level, values.value.tower, values.value.guildGold, values.value.goldRune)),
        formatSpacedNumber(experienceMultiplier * Calculations.experienceQuestMin(values.value.level, values.value.book, values.value.guildExperience, values.value.experienceRune))
      ],
      formulas: [formulas.value.questGold[0], formulas.value.questExperience[0]]
    },
    {
      label: localize('quests.max'),
      values: [
        formatValue(goldMultiplier * Calculations.goldQuestMax(values.value.level, values.value.tower, values.value.guildGold, values.value.goldRune)),
        formatSpacedNumber(experienceMultiplier * Calculations.experienceQuestMax(values.value.level, values.value.book, values.value.guildExperience, values.value.experienceRune))
      ],
      formulas: [formulas.value.questGold[1], formulas.value.questExperience[1]]
    }
  ])
})

const enemyColumns = computed(() => [...goldExperienceColumns.value, { label: localize.global('general.souls'), image: '/res/buildings/souls.webp' }])

const enemyRows = computed(() =>
  blankUnless(enemyLevel.value !== null, [
    {
      label: localize.global('general.action3'),
      values: [null, formatSpacedNumber(Calculations.experienceCalendar(values.value.enemyLevel, 2)), null],
      formulas: [null, formulas.value.dungeon, null]
    },
    {
      label: localize.global('general.tower'),
      values: [formatValue(Calculations.goldTowerEnemy(values.value.enemyLevel)), null, null],
      formulas: [formulas.value.towerEnemy, null, null]
    },
    {
      label: localize.global('dungeon_break.groups.twister'),
      values: [formatValue(Calculations.goldTwisterEnemy(values.value.enemyLevel)), formatSpacedNumber(Calculations.experienceTwisterEnemy(values.value.enemyLevel)), null],
      formulas: [formulas.value.twisterGold, formulas.value.twisterExperience, null]
    },
    {
      label: localize('tabs.underworld'),
      values: [null, null, formatValue(Calculations.souls(values.value.enemyLevel, values.value.gate, values.value.torture))],
      formulas: [null, null, formulas.value.underworldEnemy]
    }
  ])
)

const wheelValues = computed(() => {
  const fortressValues = FORTRESS[values.value.fortress - 1]
  const extractorValues = EXTRACTOR[values.value.extractor - 1]
  const fortressMultiplier = fortressEvent.value ? 2 : 1
  const forgeMultiplier = forgeEvent.value ? 2 : 1

  return {
    wood: fortressMultiplier * Calculations.resourceWheel(fortressValues[2]),
    stone: fortressMultiplier * Calculations.resourceWheel(fortressValues[3]),
    arcane: forgeMultiplier * Calculations.arcaneWheel(values.value.level),
    // Two hours of the Soul Extractor
    souls: 2 * extractorValues[1]
  }
})

const wheelRows = computed(() => {
  const multiplier = experienceEvent.value ? 2 : 1

  return blankUnless(level.value !== null, [
    {
      label: localize('experience.wheel_1'),
      image: '/res/rewards/xp_book.webp',
      values: [formatSpacedNumber(multiplier * Calculations.experienceWheelBook(values.value.level))],
      formulas: [formulas.value.wheelBook]
    },
    {
      label: localize('experience.wheel_2'),
      image: '/res/rewards/xp_books.webp',
      values: [formatSpacedNumber(multiplier * Calculations.experienceWheelBooks(values.value.level))],
      formulas: [formulas.value.wheelBooks]
    },
    {
      label: localize.global('general.wood'),
      image: '/res/rewards/wood.webp',
      values: [formatSpacedNumber(wheelValues.value.wood)],
      formulas: [formulas.value.wheelWood]
    },
    {
      label: localize.global('general.stone'),
      image: '/res/rewards/stone.webp',
      values: [formatSpacedNumber(wheelValues.value.stone)],
      formulas: [formulas.value.wheelStone]
    },
    {
      label: localize.global('tally.resources.arcane'),
      image: '/res/rewards/arcane.webp',
      values: [formatSpacedNumber(wheelValues.value.arcane)],
      formulas: [formulas.value.wheelArcane]
    },
    {
      label: localize.global('general.souls'),
      image: '/res/buildings/souls.webp',
      values: [formatSpacedNumber(wheelValues.value.souls)],
      formulas: [formulas.value.wheelSouls]
    }
  ])
})

const diceColumns = computed(() => [{ label: localize('gold.dice_3') }, { label: localize('gold.dice_4') }, { label: localize('gold.dice_5') }])

const diceRows = computed(() => {
  const dices = [0, 1, 2]
  const goldMultiplier = goldEvent.value ? 5 : 1
  const arcaneMultiplier = arcaneMagnet.value ? 1.1 : 1

  return blankUnless(level.value !== null, [
    {
      label: localize.global('general.gold'),
      image: '/res/rewards/gold.webp',
      values: dices.map((count) => formatValue(goldMultiplier * Calculations.goldDice(values.value.level, count))),
      formulas: formulas.value.diceGold
    },
    {
      label: localize.global('general.wood'),
      image: '/res/rewards/wood.webp',
      values: dices.map((count) => formatSpacedNumber(Calculations.resourceDice(wheelValues.value.wood, count))),
      formulas: formulas.value.diceWood
    },
    {
      label: localize.global('general.stone'),
      image: '/res/rewards/stone.webp',
      values: dices.map((count) => formatSpacedNumber(Calculations.resourceDice(wheelValues.value.stone, count))),
      formulas: formulas.value.diceStone
    },
    {
      label: localize.global('tally.resources.arcane'),
      image: '/res/rewards/arcane.webp',
      values: dices.map((count) => formatSpacedNumber(Calculations.resourceDice(arcaneMultiplier * wheelValues.value.arcane, count))),
      formulas: formulas.value.diceArcane
    },
    {
      label: localize.global('general.souls'),
      image: '/res/buildings/souls.webp',
      values: dices.map((count) => formatSpacedNumber(Calculations.soulsDice(wheelValues.value.souls, count))),
      formulas: formulas.value.diceSouls
    },
    { label: localize.global('tally.resources.hourglasses'), image: '/res/hourglass.png', values: dices.map((count) => String(5 * Math.pow(5, count))) }
  ])
})

const productionResultColumns = computed(() => [{ label: localize('production.hourly') }, { label: localize.global('general.buildings.capacity') }, { label: localize.global('general.buildings.full') }])

const productionRows = computed(() => {
  const [goldCapacity, goldHourly, goldTime] = getGoldPitValues(values.value.level, values.value.goldPit)
  const [experienceHourly, experienceCapacity, experienceTime] = getAcademyValues(values.value.level, values.value.academy)

  return blankUnless(level.value !== null, [
    {
      label: localize.global('general.buildings.underworld3'),
      image: '/res/rewards/gold.webp',
      values: [formatValue(goldHourly), formatSpacedNumber(goldCapacity), formatFancyTime(goldTime)],
      formulas: [formulas.value.goldPitHourly, formulas.value.goldPitCapacity, formulas.value.goldPitTime]
    },
    {
      label: localize.global('general.buildings.fortress6'),
      image: '/res/rewards/xp.webp',
      values: [formatSpacedNumber(experienceHourly), formatSpacedNumber(experienceCapacity), formatFancyTime(experienceTime)],
      formulas: [formulas.value.academyHourly, formulas.value.academyCapacity, formulas.value.academyTime]
    }
  ])
})

const gemColumns = computed(() => [{ label: localize('gold.gem_s') }, { label: localize('gold.gem_m') }, { label: localize('gold.gem_l') }])

const gemRows = computed(() =>
  blankUnless(level.value !== null, [
    {
      label: localize.global('general.gold'),
      image: '/res/rewards/gold.webp',
      values: [0, 1, 2].map((size) => formatValue(Calculations.goldGem(values.value.level, values.value.gemMine, size))),
      formulas: formulas.value.gems
    }
  ])
)

const priceColumns = computed(() => goldExperienceColumns.value.slice(0, 1))

const priceRows = computed(() => {
  const characterLevel = values.value.level
  const quality = values.value.qualityRune

  return blankUnless(level.value !== null, [
    {
      label: localize('gold.pot_10'),
      values: [formatValue(Calculations.goldPotionCost(characterLevel, quality, 0))],
      formulas: [formulas.value.potions[0]]
    },
    {
      label: localize('gold.pot_15'),
      values: [formatValue(Calculations.goldPotionCost(characterLevel, quality, 1))],
      formulas: [formulas.value.potions[1]]
    },
    {
      label: localize('gold.pot_25'),
      values: [formatValue(Calculations.goldPotionCost(characterLevel, quality, 2))],
      formulas: [formulas.value.potions[2]]
    },
    {
      label: localize('gold.pot_pm'),
      values: [formatValue(Calculations.goldLifePotionCost(characterLevel, quality))],
      formulas: [formulas.value.lifePotionMushrooms]
    },
    {
      label: localize('gold.pot_pg'),
      values: [formatValue(Calculations.goldLifePotionShroomlessCost(characterLevel, quality))],
      formulas: [formulas.value.lifePotionGold]
    },
    {
      label: localize('gold.glass'),
      values: [formatValue(Calculations.goldHourglassCost(characterLevel, quality))],
      formulas: [formulas.value.hourglass]
    },
    {
      label: localize('gold.glass_10'),
      values: [formatValue(Calculations.goldHourglassPackCost(characterLevel, quality))],
      formulas: [formulas.value.hourglasses]
    },
    {
      label: localize('gold.pot_w'),
      values: [formatValue(Calculations.goldWitchPotion(characterLevel))],
      formulas: [formulas.value.witchPotion]
    },
    {
      label: localize('gold.scroll'),
      values: [formatValue(Calculations.goldWitchScroll(characterLevel))],
      formulas: [formulas.value.witchScroll]
    },
    {
      label: localize('gold.reroll'),
      values: [formatValue(Calculations.goldFortressReroll(characterLevel))],
      formulas: [formulas.value.fortressReroll]
    }
  ])
})

const maximumItemLevel = computed(() => Calculations.maximumItemLevel(values.value.level, values.value.aura, values.value.qualityRune))

const itemSections = computed(() => {
  const itemLevel = maximumItemLevel.value
  const items = CLASS_ITEMS[classId.value]
  const damage = ItemGenerator.damage(itemLevel, items.weapon)
  const attributes = attributeRows(itemLevel)
  const equipmentFormulas = getEquipmentFormulas(itemLevel, items)

  const sections = [
    {
      title: localize.global('general.item1'),
      images: [1].map(slotImage),
      rows: [
        ...attributeRows(itemLevel, ItemGenerator.isTwoHanded(classId.value)),
        {
          label: localize('items.damage'),
          values: [`${formatTableNumber(damage.DamageMin.Min)} - ${formatTableNumber(damage.DamageMax.Max)}`],
          formulas: [equipmentFormulas.damage]
        }
      ]
    },
    ...(items.shield
      ? [
          {
            title: localize.global('general.item2'),
            images: [2].map(slotImage),
            rows: [
              ...attributes,
              {
                label: localize('items.block'),
                values: [`${ItemGenerator.blockChance(itemLevel)}%`],
                formulas: [equipmentFormulas.block]
              }
            ]
          }
        ]
      : []),
    {
      title: localize.global('stats.player.armor'),
      images: [6, 3, 5, 4, 7].map(slotImage),
      rows: [
        ...attributes,
        {
          label: localize.global('stats.player.armor'),
          values: [formatTableNumber(ItemGenerator.armor(itemLevel, items.armor).Max)],
          formulas: [equipmentFormulas.armor]
        }
      ]
    },
    {
      title: localize('items.jewelry'),
      images: [8, 9, 10].map(slotImage),
      rows: attributes
    }
  ]

  return sections.map((section) => ({
    ...section,
    rows: blankUnless(level.value !== null, section.rows)
  }))
})

const goldTableColumns = computed(() => [localize('gold_table.level'), localize('gold_table.price'), localize('gold_table.curve'), localize('gold_table.mount'), localize('gold_table.guard')])

const priceAt = computed(() => (priceAttribute.value === null ? '-' : formatCost(Calculations.goldAttributeCost(Math.max(priceAttribute.value, 1) - 1))))

const priceBetween = computed(() => {
  if (priceFrom.value === null && priceTo.value === null) return '-'

  const from = Math.max(priceFrom.value ?? 0, 1)
  const to = Math.max(priceTo.value ?? 0, from)

  return formatCost(Calculations.goldAttributeTotalCost(to - 1) - Calculations.goldAttributeTotalCost(from - 1))
})

const buildingTables = computed(() => (tab.value === 'underworld' ? underworldTables.value : fortressTables.value))

const underworldTables = computed<BuildingTableData[]>(() => [
  {
    title: localize.global('general.buildings.underworld1'),
    image: '/res/buildings/underworld/01_15.webp',
    columns: underworldColumns(),
    rows: buildRows(HEART, [(level) => (level === 1 ? 0 : formatTableNumber(level * 1000)), (level, souls) => formatTableNumber(souls)])
  },
  {
    title: localize.global('general.buildings.underworld2'),
    image: '/res/buildings/underworld/02_15.webp',
    columns: underworldColumns(localize.global('general.buildings.lure_count'), localize.global('general.buildings.lure_bonus')),
    rows: buildRows(GATE, [(level) => formatTableNumber(level * 500), (level, souls) => formatTableNumber(souls), (level) => Math.min(5, level), (level) => `${100 + Math.max(0, (level - 5) * 20)} %`])
  },
  {
    title: localize.global('general.buildings.underworld4'),
    image: '/res/buildings/underworld/04_15.webp',
    columns: underworldColumns(localize.global('general.buildings.hourly'), localize.global('general.buildings.capacity'), localize.global('general.buildings.full'), localize.global('general.buildings.storage')),
    rows: buildRows(EXTRACTOR, [
      (level) => formatTableNumber(level * 250),
      (level, souls) => formatTableNumber(souls),
      (level, souls, hourly) => formatTableNumber(hourly),
      (level, souls, hourly, storage) => formatTableNumber(storage),
      (level, souls, hourly, storage) => formatFancyTime((3600000 * storage) / hourly),
      (level, souls, hourly, storage, capacity) => formatTableNumber(capacity)
    ])
  },
  {
    title: localize.global('general.buildings.underworld5'),
    image: '/res/buildings/underworld/05_15.webp',
    columns: underworldColumns(localize.global('general.buildings.goblins')),
    rows: buildRows(GOBLIN_PIT, [(level) => formatTableNumber(level * 400), (level, souls) => formatTableNumber(souls), (level, souls, goblins) => goblins])
  },
  {
    title: localize.global('general.buildings.underworld6'),
    image: '/res/buildings/underworld/06_15.webp',
    columns: underworldColumns(localize.global('general.buildings.lure_bonus')),
    rows: buildRows(TORTURE_CHAMBER, [(level) => formatTableNumber(level * 660), (level, souls) => formatTableNumber(souls), (level) => `${100 + level * 10} %`])
  },
  {
    title: localize.global('general.buildings.underworld7'),
    image: '/res/buildings/underworld/07_15.webp',
    columns: underworldColumns(localize.global('general.buildings.critical_bonus')),
    rows: buildRows(GLADIATOR_TRAINER, [(level) => formatTableNumber(level * 700), (level, souls) => formatTableNumber(souls), (level) => `${100 + level * 5} %`])
  },
  {
    title: localize.global('general.buildings.underworld8'),
    image: '/res/buildings/underworld/08_15.webp',
    columns: underworldColumns(localize.global('general.buildings.trolls')),
    rows: buildRows(TROLL_BLOCK, [(level) => formatTableNumber(level * 990), (level, souls) => formatTableNumber(souls), (level, souls, trolls) => trolls])
  },
  {
    title: localize.global('general.buildings.underworld9'),
    image: '/res/buildings/underworld/09_15.webp',
    columns: underworldColumns(localize.global('general.buildings.thirst_free'), localize.global('general.buildings.thirst_usable'), localize.global('general.buildings.capacity')),
    rows: buildRows(TIME_MACHINE, [(level) => formatTableNumber(level * 10000), (level, souls) => formatTableNumber(souls), (level) => getThirst(level), (level) => 4 * getThirst(level), (level) => 100 * getThirst(level)])
  },
  {
    title: localize.global('general.buildings.underworld10'),
    image: '/res/buildings/underworld/10_15.webp',
    columns: underworldColumns(),
    rows: buildRows(KEEPER, [(level) => formatTableNumber(level * 1500), (level, souls) => formatTableNumber(souls)])
  },
  {
    title: localize.global('general.buildings.underworld3'),
    image: '/res/buildings/underworld/03_15.webp',
    columns: underworldColumns(localize.global('general.buildings.capacity'), localize.global('general.buildings.hourly'), localize.global('general.buildings.full')),
    rows: buildRows(
      GOLD_PIT,
      [
        (level) => formatTableNumber(level > 15 ? 10e6 : level * 1000),
        (level, souls) => formatTableNumber(souls),
        (level) => formatSpacedNumber(getGoldPitValues(values.value.level, level)[0]),
        (level) => formatSpacedNumber(getGoldPitValues(values.value.level, level)[1]),
        (level) => formatFancyTime(getGoldPitValues(values.value.level, level)[2])
      ],
      { underworld: true }
    )
  }
])

const fortressTables = computed<BuildingTableData[]>(() => [
  {
    title: localize.global('general.buildings.fortress1'),
    image: '/res/buildings/fortress/01_20.webp',
    columns: [localize.global('general.level'), localize.global('general.buildings.time'), localize.global('general.gold'), localize.global('general.wood'), localize.global('general.stone'), localize.global('general.wood_cap'), localize.global('general.stone_cap')],
    rows: buildRows(FORTRESS, [(level) => formatTableNumber(level * 10), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level, wood, stone, maxWood) => formatTableNumber(maxWood), (level, wood, stone, maxWood, maxStone) => formatTableNumber(maxStone)])
  },
  {
    title: localize.global('general.buildings.fortress2'),
    image: '/res/buildings/fortress/02_15.webp',
    columns: fortressColumns(localize.global('general.reduction')),
    rows: buildRows(QUARTERS, [(level) => level, (level) => formatTableNumber(level * 5), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => `${level * 5} %`])
  },
  {
    title: localize.global('general.buildings.fortress3'),
    image: '/res/buildings/fortress/03_20.webp',
    columns: productionColumns(),
    rows: buildRows(WOODCUTTER, [
      (level) => level,
      (level) => formatTableNumber(level * 2),
      (level, wood) => formatTableNumber(wood),
      (level, wood, stone) => formatTableNumber(stone),
      (level, wood, stone, capacity, hourly) => formatTableNumber(hourly),
      (level, wood, stone, capacity) => formatTableNumber(capacity),
      (level, wood, stone, capacity, hourly) => formatFancyTime((3600000 * capacity) / hourly)
    ])
  },
  {
    title: localize.global('general.buildings.fortress4'),
    image: '/res/buildings/fortress/04_20.webp',
    columns: productionColumns(),
    rows: buildRows(QUARRY, [
      (level) => level,
      (level) => formatTableNumber(level * 3),
      (level, wood) => formatTableNumber(wood),
      (level, wood, stone) => formatTableNumber(stone),
      (level, wood, stone, capacity, hourly) => formatTableNumber(hourly),
      (level, wood, stone, capacity) => formatTableNumber(capacity),
      (level, wood, stone, capacity, hourly) => formatFancyTime((3600000 * capacity) / hourly)
    ])
  },
  {
    title: localize.global('general.buildings.fortress5'),
    image: '/res/buildings/fortress/05_20.webp',
    columns: fortressColumns(`${localize.global('general.gem')} ${localize.global('general.gold')}`, `${localize.global('general.gem')} ${localize.global('general.wood')}`, `${localize.global('general.gem')} ${localize.global('general.stone')}`, `${localize.global('general.gem')} ${localize.global('general.time')}`),
    rows: [
      ...buildRows(GEMMINE, [
        (level) => Math.min(20, Math.max(3, level)),
        (level) => formatTableNumber(level > 20 ? 10e6 : level * 15),
        (level, wood) => formatTableNumber(wood),
        (level, wood, stone) => formatTableNumber(stone),
        (level) => formatTableNumber(Math.min(3000, level * 150)),
        (level, wood, stone, gemWood) => formatTableNumber(gemWood),
        (level, wood, stone, gemWood, gemStone) => formatTableNumber(gemStone),
        (level) => formatFancyTime(gemTime(GEMTIME[Math.min(19, level - 1)] * 60000, values.value.quarters))
      ]),
      ['...', '...', '...', '...', '...', '...', '...', '...', '...', '...'],
      ['100', formatFancyTime(buildTime(100, values.value.quarters)), '20', formatSpacedNumber(10e6), formatSpacedNumber(300e6), formatSpacedNumber(100e6), formatSpacedNumber(3000), formatSpacedNumber(4.5e6), formatSpacedNumber(1.5e6), formatFancyTime(gemTime(90000000, values.value.quarters))]
    ]
  },
  {
    title: localize.global('general.buildings.fortress6'),
    image: '/res/buildings/fortress/06_20.webp',
    columns: productionColumns(),
    rows: buildRows(ACADEMY, [
      (level) => Math.max(6, level),
      (level) => formatTableNumber(level * 7),
      (level, wood) => formatTableNumber(wood),
      (level, wood, stone) => formatTableNumber(stone),
      (level) => formatSpacedNumber(getAcademyValues(values.value.level, level)[0]),
      (level) => formatSpacedNumber(getAcademyValues(values.value.level, level)[1]),
      (level) => formatFancyTime(getAcademyValues(values.value.level, level)[2])
    ])
  },
  {
    title: localize.global('general.buildings.fortress7'),
    image: '/res/buildings/fortress/07_15.webp',
    columns: fortressColumns(localize.global('general.buildings.archers')),
    rows: buildRows(ARCHERY, [(level) => Math.max(5, level), (level) => formatTableNumber(level * 5), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => level * 2])
  },
  {
    title: localize.global('general.buildings.fortress8'),
    image: '/res/buildings/fortress/08_15.webp',
    columns: fortressColumns(localize.global('general.buildings.warriors')),
    rows: buildRows(BARRACKS, [(level) => Math.max(4, level), (level) => formatTableNumber(level * 5), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => level * 3])
  },
  {
    title: localize.global('general.buildings.fortress9'),
    image: '/res/buildings/fortress/09_15.webp',
    columns: fortressColumns(localize.global('general.buildings.mages')),
    rows: buildRows(MAGES, [(level) => Math.max(7, level), (level) => formatTableNumber(level * 6), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => level])
  },
  {
    title: localize.global('general.buildings.fortress10'),
    image: '/res/buildings/fortress/10_15.webp',
    columns: fortressColumns(localize.global('general.buildings.backpack_size')),
    rows: [
      ...buildRows(TREASURY, [(level) => Math.max(2, level), (level) => formatTableNumber(Math.min(level, 15) * 25), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level) => 5 + level]),
      ['...', '...', '...', '...', '...', '...', '...'],
      ['45', formatFancyTime(buildTime(15, values.value.quarters)), '20', formatSpacedNumber(3750), formatSpacedNumber(5760000), formatSpacedNumber(1872000), '50']
    ]
  },
  {
    title: localize.global('general.buildings.fortress11'),
    image: '/res/buildings/fortress/11_20.webp',
    columns: fortressColumns(),
    rows: buildRows(SMITHY, [(level) => Math.max(7, level), (level) => formatTableNumber(level * 4), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone)])
  },
  {
    title: localize.global('general.buildings.fortress12'),
    image: '/res/buildings/fortress/12_20.webp',
    columns: fortressColumns(`${localize.global('general.fight')} ${localize.global('general.level')}`),
    rows: buildRows(WALL, [(level) => Math.max(4, level), (level) => formatTableNumber(level * 15), (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone), (level, wood, stone, fightLevel) => fightLevel])
  },
  {
    title: localize.global('general.buildings.knights'),
    image: '/res/guild/knights.webp',
    columns: [localize.global('general.level'), localize.global('general.buildings.fortress1'), localize.global('general.wood'), localize.global('general.stone')],
    rows: buildRows(KNIGHTS, [(level) => level, (level, wood) => formatTableNumber(wood), (level, wood, stone) => formatTableNumber(stone)], { time: false })
  }
])

watch(tab, (value) => {
  building.value = 0

  if (value === 'gold_table' && goldTableRows.value.length === 0) {
    goldTableRows.value = buildGoldTableRows()
  }

  window.scrollTo(0, 0)
})

function readValues(player: PlayerModel) {
  const group = player.Group.Group
  const raidBonus = 2 * Math.min(group?.Raid ?? 0, 50)

  return {
    level: player.Level,
    class: player.Class,
    aura: player.Toilet.Aura ?? player.Deeds?.Progress?.Aura ?? null,
    guildGold: (group?.TotalTreasure ?? 0) + raidBonus,
    guildExperience: (group?.TotalInstructor ?? 0) + raidBonus,
    hydra: group?.Hydra ?? 0,
    tower: Math.max(0, player.Dungeons.Tower),
    book: Math.min(Math.round(100 * player.BookPercentage), 100),
    mount: Math.min(player.Mount, 4),
    fortress: player.Fortress.Fortress || null,
    extractor: player.Underworld?.Extractor || null,
    gemMine: player.Fortress.GemMine || null,
    academy: player.Fortress.Academy || null,
    quarters: player.Fortress.LaborerQuarters,
    goldPit: player.Underworld?.GoldPit || null,
    gate: player.Underworld?.Gate ?? null,
    torture: player.Underworld?.Torture ?? null,
    qualityRune: player.Runes.Quality,
    goldRune: player.Runes.Gold,
    experienceRune: player.Runes.XP,
    experienceScroll: !!player.Items.Head.HasEnchantment,
    goldScroll: !!player.Items.Ring.HasEnchantment
  }
}

function fillFromPlayer(player: PlayerModel) {
  const playerValues = readValues(player)

  level.value = playerValues.level
  classId.value = playerValues.class
  aura.value = playerValues.aura
  mount.value = playerValues.mount
  book.value = playerValues.book
  tower.value = playerValues.tower
  guildGold.value = playerValues.guildGold
  guildExperience.value = playerValues.guildExperience
  hydra.value = playerValues.hydra
  goldRune.value = playerValues.goldRune
  experienceRune.value = playerValues.experienceRune
  qualityRune.value = playerValues.qualityRune
  fortress.value = playerValues.fortress
  quartersLevel.value = playerValues.quarters
  gemMine.value = playerValues.gemMine
  academy.value = playerValues.academy
  goldPit.value = playerValues.goldPit
  extractor.value = playerValues.extractor
  gate.value = playerValues.gate
  torture.value = playerValues.torture
  goldScroll.value = playerValues.goldScroll
  experienceScroll.value = playerValues.experienceScroll
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function blankUnless<TRow extends { values: (string | null)[] }>(known: boolean, rows: TRow[]) {
  return known ? rows : rows.map((row) => ({ ...row, values: row.values.map((value) => value && '-'), formulas: undefined }))
}

function roundShort(value: number) {
  return Math.ceil(value * 100) / 100
}

function formatValue(value: number) {
  return value >= 999 ? formatSpacedNumber(value) : String(roundShort(value))
}

// Non-breaking space, so a number never wraps
function formatTableNumber(value: number) {
  return formatSpacedNumber(value, '\u00a0')
}

function formatCost(value: number) {
  return value >= 10 ? formatSpacedNumber(value) : String(roundShort(value))
}

function slotImage(type: number) {
  return `/${Loca.slot(type)}`
}

function attributeRows(itemLevel: number, twoHanded = false) {
  const single = ItemGenerator.attributes(itemLevel, 'Single', twoHanded)[0]
  const double = ItemGenerator.attributes(itemLevel, 'Double', twoHanded)
  const epic = ItemGenerator.attributes(itemLevel, 'Epic', twoHanded)[0]
  const epicAll = ItemGenerator.attributes(itemLevel, 'EpicAll', twoHanded)[0]

  const rows = [
    { label: localize('items.single'), values: [formatTableNumber(single.Max)] },
    // The second attribute is lowest when the first one is highest
    { label: localize('items.double'), values: [`${formatTableNumber(double[0].Max)} + ${formatTableNumber(double[1].Min)}`] },
    { label: localize('items.epic'), values: [formatTableNumber(epic.Max)] },
    { label: localize('items.epic_all'), values: [formatTableNumber(epicAll.Max)] }
  ]

  const attributeFormulas = getAttributeFormulas(itemLevel, twoHanded)

  return rows.map((row, index) => ({
    ...row,
    formulas: [attributeFormulas[index]]
  }))
}

function formatFancyTime(duration: number) {
  const value = Math.ceil(duration)

  const days = Math.trunc(value / (1000 * 60 * 60 * 24))
  const hours = Math.trunc((value % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.trunc((value % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.trunc((value % (1000 * 60)) / 1000)

  if (days > 100) {
    return '-'
  }

  const parts = [days > 0 ? `${days}d` : '', hours > 0 ? `${hours}h` : '', minutes > 0 ? `${minutes}m` : '', seconds > 0 ? `${seconds}s` : '']

  return parts
    .filter((part) => part)
    .slice(0, 2)
    .join(' ')
}

function getAcademyValues(level: number, academy: number) {
  const hourly = Calculations.experienceAcademyHourly(level, academy)
  const capacity = Calculations.experienceAcademyCapacity(level, academy)

  return [hourly, capacity, (capacity / hourly) * 3600000]
}

function getGoldPitValues(level: number, pit: number) {
  const hourly = Calculations.goldPitHourly(level, pit)
  const capacity = Calculations.goldPitCapacity(level, pit)

  return [capacity, hourly, (3600000 * capacity) / hourly]
}

function getThirst(level: number) {
  return level > 10 ? 10 + (level - 10) * 2 : level
}

function underworldColumns(...columns: string[]) {
  return [localize.global('general.level'), localize.global('general.buildings.time'), localize.global('general.gold'), localize.global('general.souls'), ...columns]
}

function fortressColumns(...columns: string[]) {
  return [localize.global('general.level'), localize.global('general.buildings.time'), localize.global('general.buildings.fortress1'), localize.global('general.gold'), localize.global('general.wood'), localize.global('general.stone'), ...columns]
}

function productionColumns() {
  return fortressColumns(localize.global('general.buildings.hourly'), localize.global('general.buildings.capacity'), localize.global('general.buildings.full'))
}

function buildRows(data: (number | number[])[], generators: CellGenerator[], options: { time?: boolean; underworld?: boolean } = {}) {
  return data.map((entry, index) => {
    const level = index + 1
    const costs = Array.isArray(entry) ? entry : [entry]
    const time = options.time === false ? [] : [formatFancyTime(buildTime(level, values.value.quarters, options.underworld))]

    return [String(level), ...time, ...generators.map((generator) => String(generator(level, ...costs)))]
  })
}

function buildGoldTableRows() {
  const rows: string[][] = []

  for (let attribute = 0; attribute < 3155; attribute++) {
    const price = formatValue(Calculations.goldAttributeCost(attribute))

    if (attribute < 632) {
      const curve = Calculations.gold(attribute + 1)
      const mount = (Math.trunc(curve / 10) * 12) / 100

      rows.push([String(attribute + 1), price, formatValue(curve / 100), formatValue(Math.min(10e6, mount)), formatValue(mount / 3)])
    } else {
      rows.push([String(attribute + 1), price, '', '', ''])
    }
  }

  rows.push(['3156+', formatSpacedNumber(10e6), '', '', ''])

  return rows
}

function copyGoldTable(commaDecimals: boolean) {
  const transform = (value: string) => (commaDecimals ? value.replaceAll(' ', '').replaceAll('.', ',') : value.replaceAll(' ', ''))

  const head = goldTableColumns.value.map((column) => `<th>${column}</th>`).join('')
  const body = goldTableRows.value.map((row) => `<tr>${row.map((cell) => `<td>${transform(cell)}</td>`).join('')}</tr>`).join('')

  const table = document.createElement('table')
  table.innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>`

  document.body.appendChild(table)

  copyElement(table)

  document.body.removeChild(table)
}
</script>
