<template>
  <Page width="1280px">
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <StatisticsIntegration v-if="!synchronization.isActive" type="players" :profile="SELF_PROFILE" :scope="listIdlePlayers" @select="load" />
    </template>

    <div class="fixed inset-0 -z-10 bg-[linear-gradient(rgb(15_15_16/0.25),rgb(15_15_16/0.45)),url(/res/backgrounds/arena.webp)] bg-cover bg-top" />

    <div class="lg:hidden">
      <div class="sticky top-[50px] z-5 -mx-4 -mt-5 border-b border-white/12 bg-page/90 px-4 py-2.5 backdrop-blur-[18px] backdrop-saturate-125">
        <SFToggleGroup v-model="upgradeMode" :options="upgradeModeOptions" class="[&_button]:px-0! [&_button]:py-[11px] [&_button]:text-[13px]!" />
      </div>
      <div class="mt-3.5 grid grid-cols-[1fr_1fr_auto] gap-2.5">
        <SFSelect v-model="suggestMode" :options="suggestOptions" class="[&_button]:py-[11px]" />
        <SFSelect v-model="numberMode" :options="numberOptions" class="[&_button]:py-[11px]" />
        <RuneRanges :runes="runes ?? 0" size="lg" />
      </div>

      <GlassPane class="mt-3.5">
        <div class="grid grid-cols-2 gap-2.5 px-3 py-2 [&_label]:text-xs [&_label]:text-white/55">
          <SFNumber v-model="runes" :label="localize('table.runes')" :min="0" :step="1" class="py-[11px]!" />
          <SFNumber v-model="money" :min="0" :step="1" class="py-[11px]!">
            <template #label>
              <span class="flex justify-between">
                {{ localize('table.money_current') }}
                <span class="font-normal">{{ results.totals.money }}</span>
              </span>
            </template>
          </SFNumber>
        </div>
        <div class="grid grid-cols-4 gap-1.5 px-3 pb-2.5">
          <div v-for="income in incomes" :key="income.label" class="flex flex-col gap-1 whitespace-nowrap">
            <span class="text-xs font-bold text-white/55">{{ income.label }}</span>
            {{ income.text }}
          </div>
        </div>
        <div class="flex items-center justify-between border-t border-line px-3 py-2.5">
          <span class="text-xs font-bold text-white/55">{{ localize('table.money_spent') }}</span>
          {{ results.totals.spent }}
        </div>
      </GlassPane>

      <GlassPane class="mt-3.5 overflow-hidden">
        <div class="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-white/55">
          <span class="flex-1">{{ localize('table.building') }}</span>
          <span class="flex w-19.5 flex-col items-end">
            <span>{{ localize('table.upgrade_money') }}</span>
            <span>{{ localize('table.upgrade_estimation') }}</span>
          </span>
          <span class="w-19 text-center">{{ localize('table.level_next') }}</span>
        </div>
        <CompactBuildingRow
          v-for="({ name }, index) in BUILDINGS"
          :key="name"
          v-model:level="levels[index]"
          v-model:upgrade="upgrades[index]"
          :name="localize.global(`general.idle_building.${name}`)"
          :image="`/res/idle/${index + 1}.webp`"
          :open="openBuilding === index"
          :suggested="results.suggestedIndex === index"
          :preview="upgradeMode !== null"
          :upgrade-options="upgradeOptions"
          :level-min="index === 0 ? 1 : 0"
          :level-next="results.rows[index].levelNext"
          :cost="results.rows[index].upgradeMoney"
          :estimation="results.rows[index].upgradeEstimationShort"
          :cycle-duration="results.rows[index].cycleDuration"
          :cycle-money="results.rows[index].cycleMoney"
          :money-share="results.rows[index].moneyShare"
          @toggle="toggleBuilding(index)"
          @apply="applyNextLevel(index)"
        />
      </GlassPane>
    </div>

    <div class="grid grid-cols-[2fr_1fr_1fr_auto] items-center gap-3.5 max-lg:hidden">
      <SFToggleGroup v-model="upgradeMode" :options="upgradeModeOptions" />
      <SFSelect v-model="suggestMode" :options="suggestOptions" />
      <SFSelect v-model="numberMode" :options="numberOptions" />
      <RuneRanges :runes="runes ?? 0" size="md" />
    </div>

    <GlassPane class="mt-3.5 px-1.5 pt-0.5 pb-1 max-lg:hidden">
      <SFTable fixed dense plain>
        <template #header>
          <SFTableRow>
            <SFTableHeader>{{ localize('table.runes') }}</SFTableHeader>
            <SFTableHeader />
            <SFTableHeader>{{ localize('table.money_current') }}</SFTableHeader>
            <SFTableHeader />
            <SFTableHeader>{{ localize('table.money_spent') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.money_1h') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.money_8h') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.money_1d') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.money_7d') }}</SFTableHeader>
          </SFTableRow>
        </template>
        <SFTableRow>
          <SFTableCell>
            <SFNumber v-model="runes" :placeholder="localize('table.runes')" :min="0" :step="1" />
          </SFTableCell>
          <SFTableCell>{{ results.totals.runes }}</SFTableCell>
          <SFTableCell>
            <SFNumber v-model="money" :placeholder="localize('table.money_current')" :min="0" :step="1" />
          </SFTableCell>
          <SFTableCell>{{ results.totals.money }}</SFTableCell>
          <SFTableCell>{{ results.totals.spent }}</SFTableCell>
          <SFTableCell>{{ results.totals.hour }}</SFTableCell>
          <SFTableCell>{{ results.totals.eightHours }}</SFTableCell>
          <SFTableCell>{{ results.totals.day }}</SFTableCell>
          <SFTableCell>{{ results.totals.week }}</SFTableCell>
        </SFTableRow>
      </SFTable>
    </GlassPane>

    <GlassPane class="mt-3.5 px-1.5 pt-0.5 pb-1 max-lg:hidden">
      <SFTable fixed dense plain>
        <template #header>
          <SFTableRow>
            <SFTableHeader class="w-[18%]">{{ localize('table.building') }}</SFTableHeader>
            <SFTableHeader>{{ localize.global('general.upgrades') }}</SFTableHeader>
            <SFTableHeader class="w-[8%]">{{ localize.global('general.level') }}</SFTableHeader>
            <SFTableHeader class="w-[8%]">{{ localize('table.level_next') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.cycle_duration') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.cycle_money') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.money_share') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.upgrade_money') }}</SFTableHeader>
            <SFTableHeader>{{ localize('table.upgrade_estimation') }}</SFTableHeader>
          </SFTableRow>
        </template>
        <SFTableRow v-for="({ name }, index) in BUILDINGS" :key="name">
          <SFTableCell class="text-sm font-bold" :class="{ 'text-accent': results.suggestedIndex === index }">
            <div class="flex items-center gap-5">
              <BuildingPicture :image="`/res/idle/${index + 1}.webp`" :upgrade="Number(upgrades[index])" />
              {{ localize.global(`general.idle_building.${name}`) }}
            </div>
          </SFTableCell>
          <SFTableCell>
            <SFSelect v-model="upgrades[index]" :options="upgradeOptions" />
          </SFTableCell>
          <SFTableCell>
            <SFNumber v-model="levels[index]" :required="index === 0" :min="index === 0 ? 1 : 0" :max="25000" :step="1" />
          </SFTableCell>
          <SFTableCell>
            <SFButton block :disabled="results.rows[index].levelNext === levels[index]" @click="applyNextLevel(index)">{{ results.rows[index].levelNext }}</SFButton>
          </SFTableCell>
          <SFTableCell :class="outputClasses">{{ results.rows[index].cycleDuration }}</SFTableCell>
          <SFTableCell :class="outputClasses">{{ results.rows[index].cycleMoney }}</SFTableCell>
          <SFTableCell :class="outputClasses">{{ results.rows[index].moneyShare }}</SFTableCell>
          <SFTableCell :class="outputClasses">{{ results.rows[index].upgradeMoney }}</SFTableCell>
          <SFTableCell :class="outputClasses">{{ results.rows[index].upgradeEstimation }}</SFTableCell>
        </SFTableRow>
      </SFTable>
    </GlassPane>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import SFToggleGroup from '@library/SFToggleGroup.vue'
import { formatNamedNumber } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { type PlayerIdle, type PlayerModel } from '~/core/models/player'
import { SELF_PROFILE } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import GlassPane from '~/pages/components/GlassPane.vue'
import BuildingPicture from '~/pages/idle/BuildingPicture.vue'
import CompactBuildingRow from '~/pages/idle/CompactBuildingRow.vue'
import RuneRanges from '~/pages/idle/RuneRanges.vue'
import Page from '~/pages/Page.vue'
import { BUILDINGS, Building, MAX_LEVEL, MULTIPLIERS } from '~/playa/idle'

defineOptions({
  name: 'IdlePage'
})

const localize = useLocalize('idle')

const upgradeMode = ref<string | null>(null)
const suggestMode = ref('0')
const numberMode = ref('0')

const runes = ref<number | null>(0)
const money = ref<number | null>(0)
const levels = ref<(number | null)[]>(BUILDINGS.map((_, index) => (index === 0 ? 1 : 0)))
const upgrades = ref(BUILDINGS.map(() => '0'))

const openBuilding = ref<number | null>(null)

const synchronization = useGameSynchronization({
  snapshot: (player) => [player.Identifier, readValues(player)],
  onChange: load,
  fields: () => [runes.value, money.value, levels.value, upgrades.value]
})

const upgradeModeOptions = computed(() => [
  {
    value: '1',
    label: '1'
  },
  {
    value: '2',
    label: '10'
  },
  {
    value: '3',
    label: '25'
  },
  {
    value: '4',
    label: '100'
  },
  {
    value: '5',
    label: localize('topbar.upgrade.max')
  },
  {
    value: '6',
    label: 'BP'
  }
])

const suggestOptions = computed(() => ['0', '1', '2'].map((value) => ({ value, label: localize(`topbar.suggest.${value}`) })))

const numberOptions = computed(() => ['0', '1'].map((value) => ({ value, label: localize(`topbar.number.${value}`) })))

const upgradeOptions = computed(() => ['0', '1', '2', '3', '4'].map((value) => ({ value, label: localize(`upgrades.${value}`) })))

const outputClasses = computed(() => ({ 'text-accent': upgradeMode.value !== null }))

// One value per second of a day
const CURVE_LENGTH = 86401

const results = computed(() => {
  const clampedLevels = levels.value.map((level, index) => Math.min(Math.max(level ?? 0, index === 0 ? 1 : 0), MAX_LEVEL))

  const modeUpgrade = Number(upgradeMode.value ?? 0)
  const modeSuggest = Number(suggestMode.value)
  const runeCount = runes.value ?? 0
  const runeMultiplier = Math.trunc(1 + runeCount * 0.05)
  const currentMoney = money.value ?? 0

  let moneySpent = 0
  let productionApproximate = 0
  let productionHourlyApproximate = 0
  const productionCurve = new Array<number>(CURVE_LENGTH).fill(0)

  let amortizationIndex = 0
  let amortizationValue = 0

  BUILDINGS.forEach(({ building }, index) => {
    const level = clampedLevels[index]
    const boost = upgradeToModifiers(Number(upgrades.value[index]))

    moneySpent += building.getUpgradePrice(index === 0 ? 1 : 0, level)

    productionApproximate += runeMultiplier * boost.rate * building.getProductionRate(level)
    productionHourlyApproximate += runeMultiplier * boost.rate * building.getProductionRate(level) * 3600

    for (let i = 0; i < CURVE_LENGTH; i++) {
      productionCurve[i] += runeMultiplier * boost.money * building.getProductionReduced(level, i, boost.duration)
    }

    let amortization = Infinity
    let amortizationBreakpoint = Infinity

    if (modeUpgrade === 5) {
      const affordableLevel = building.getAffordableLevel(level, currentMoney)

      if (affordableLevel > level) {
        amortization = building.getAmortisation(level, affordableLevel - level) / boost.rate

        if (affordableLevel >= Building.getBreakpointLevel(Building.getNearestBreakpoint(level) + 1)) {
          amortizationBreakpoint = building.getBreakpointAmortisation(level) / boost.rate
        }
      }
    } else {
      amortization = building.getAmortisation(level, modeUpgrade > 0 && modeUpgrade < 5 ? MULTIPLIERS[modeUpgrade - 1] : 1) / boost.rate
      amortizationBreakpoint = building.getBreakpointAmortisation(level) / boost.rate
    }

    if (modeSuggest === 1) {
      if (index === 0 || (modeUpgrade < 6 && amortization < amortizationValue)) {
        amortizationIndex = index
        amortizationValue = amortization
      }
    } else if (modeSuggest === 2) {
      if (index === 0 || amortizationBreakpoint < amortizationValue) {
        amortizationIndex = index
        amortizationValue = amortizationBreakpoint
      }
    } else if (index === 0 || (modeUpgrade < 6 && amortization < amortizationValue) || amortizationBreakpoint < amortizationValue) {
      amortizationIndex = index
      amortizationValue = modeUpgrade < 6 ? Math.min(amortization, amortizationBreakpoint) : amortizationBreakpoint
    }
  })

  const rows = BUILDINGS.map(({ building }, index) => {
    const level = clampedLevels[index]
    const boost = upgradeToModifiers(Number(upgrades.value[index]))

    let target = 0

    if (modeUpgrade === 5) {
      target = building.getAffordableLevel(level, currentMoney)
    } else if (modeUpgrade === 6) {
      target = Math.min(MAX_LEVEL, Building.getBreakpointLevel(Building.getNearestBreakpoint(level) + 1))
    } else if (modeUpgrade > 0) {
      target = Math.min(MAX_LEVEL, level + MULTIPLIERS[modeUpgrade - 1])
    }

    let moneyShare
    let cycleMoney

    if (target) {
      moneyShare = `+${((100 * (building.getProductionRate(target) - building.getProductionRate(level)) * boost.rate * runeMultiplier) / productionApproximate).toFixed(1)}%`
      cycleMoney = `+${formatNumber(Math.trunc((building.getCycleProduction(target) - building.getCycleProduction(level)) * boost.money * runeMultiplier))}`
    } else {
      moneyShare = `${((100 * building.getProductionRate(level) * boost.rate * runeMultiplier) / productionApproximate).toFixed(1)}%`
      cycleMoney = formatNumber(building.getCycleProduction(level) * boost.money * runeMultiplier)
    }

    let upgradeCost = 0
    let upgradeMoney = ''
    let upgradeEstimation = ''
    let upgradeEstimationShort = ''

    if (level < MAX_LEVEL) {
      upgradeCost = building.getUpgradePrice(level, target > level ? target - level : 1)
      upgradeMoney = formatNumber(upgradeCost)

      const missingMoney = Math.max(0, upgradeCost - currentMoney)
      const estimationPrecise = productionCurve.findIndex((value) => value >= missingMoney)
      const estimation = estimationPrecise === -1 ? missingMoney / productionApproximate : estimationPrecise

      if (estimation < 604800) {
        upgradeEstimation = getFormattedDuration(estimation)
        upgradeEstimationShort = getFormattedDuration(estimation, 2)
      } else {
        upgradeEstimation = '> 7D'
        upgradeEstimationShort = '> 7D'
      }
    }

    return {
      levelNext: target || level,
      cycleDuration: getFormattedDuration(boost.duration * building.getCycleDuration(target || level)),
      cycleMoney,
      moneyShare,
      upgradeCost,
      upgradeMoney,
      upgradeEstimation,
      upgradeEstimationShort
    }
  })

  return {
    suggestedIndex: amortizationValue === Infinity ? -1 : amortizationIndex,
    totals: {
      runes: formatNumber(runeCount),
      money: formatNumber(currentMoney),
      spent: formatNumber(moneySpent),
      hour: formatNumber(productionCurve[3600]),
      eightHours: formatNumber(productionCurve[28800]),
      day: formatNumber(productionCurve[86400]),
      week: formatNumber(168 * productionHourlyApproximate)
    },
    rows
  }
})

const incomes = computed(() => [
  {
    label: localize('table.money_1h'),
    text: results.value.totals.hour
  },
  {
    label: localize('table.money_8h'),
    text: results.value.totals.eightHours
  },
  {
    label: localize('table.money_1d'),
    text: results.value.totals.day
  },
  {
    label: localize('table.money_7d'),
    text: results.value.totals.week
  }
])

function getFormattedDuration(duration: number, unitLimit = 4) {
  const seconds = Math.trunc(duration)

  const s = seconds % 60
  const m = ((seconds - (seconds % 60)) / 60) % 60
  const h = ((seconds - (seconds % 3600)) / 3600) % 24
  const d = (seconds - (seconds % 86400)) / 86400

  const units = [`${d}D`, `${h}H`, `${m}M`, `${s}S`]
  const first = d ? 0 : h ? 1 : m ? 2 : 3

  return units.slice(first, first + unitLimit).join(' ')
}

function formatNumber(value: number) {
  if (numberMode.value === '0' || value < 1e6) {
    return formatNamedNumber(Math.trunc(value))
  } else {
    return value.toExponential(3).replace('+', '')
  }
}

// Upgrade 0 none, 1 speed, 2 gold, 3 both, 4 platinum
function upgradeToModifiers(upgrade: number) {
  return {
    rate: Math.pow(2, upgrade - (upgrade > 1 ? 1 : 0)),
    duration: upgrade === 1 || upgrade > 2 ? 0.5 : 1,
    money: upgrade === 4 ? 4 : upgrade > 1 ? 2 : 1
  }
}

function toggleBuilding(index: number) {
  openBuilding.value = openBuilding.value === index ? null : index
}

function applyNextLevel(index: number) {
  const row = results.value.rows[index]

  money.value = Math.max(0, (money.value ?? 0) - row.upgradeCost)
  levels.value[index] = row.levelNext
}

function listIdlePlayers() {
  return DatabaseManager.getLatestPlayers(true).filter((player) => player.Level >= 105 && player.Idle)
}

function readUpgrade(idle: PlayerIdle | undefined, index: number) {
  const money = idle?.Upgrades.Money[index]
  const speed = idle?.Upgrades.Speed[index]

  return String(money === 3 ? 4 : money === 1 && speed === 1 ? 3 : money === 1 ? 2 : speed === 1 ? 1 : 0)
}

function readValues(player: PlayerModel) {
  const idle = player.Level >= 105 ? player.Idle : undefined

  return {
    runes: idle?.Runes ?? 0,
    money: idle?.Money ?? 0,
    levels: BUILDINGS.map((_, index) => idle?.Buildings[index] ?? (index === 0 ? 1 : 0)),
    upgrades: BUILDINGS.map((_, index) => readUpgrade(idle, index))
  }
}

function load(player: PlayerModel) {
  const values = readValues(player)

  runes.value = values.runes
  money.value = values.money
  levels.value = values.levels
  upgrades.value = values.upgrades
}
</script>
