<template>
  <Page>
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <StatisticsIntegration v-if="!synchronization.isActive" type="players" :profile="SELF_PROFILE" :scope="listOwnPlayers" cheats @select="insertPlayer" />
      <span v-if="isSimulatorDebug" class="mx-1.5 h-5 w-px bg-tint-strong" />
      <SimulatorDebug logs @log="runLogged" />
    </template>

    <SimulatorPasteTarget @paste="fillFromPaste" />

    <div class="grid gap-7 md:grid-cols-2">
      <PlayerEditor ref="editor-ref" name-readonly :equipment="source !== null" @copy="copyPlayer" @change="synchronization.pause" @view="changeItemView">
        <template #equipment>
          <EquipmentEditor v-if="source" :source="source" :index="0" :swaps="swaps" :character="characterState" @change="changeEquipment" />
        </template>
      </PlayerEditor>

      <div class="min-w-0">
        <div class="grid grid-cols-16 items-center gap-3.5">
          <SimulatorSettings ref="settings-ref" storage-key="portal_sim" :default-threads="4" :default-iterations="10000" class="col-span-16 sm:col-span-6" />
          <SFButton variant="outline" block :disabled="isSimulating ? 'loading' : isLogging || !isValid" class="col-span-16 sm:col-span-10" @click="simulate">
            {{ localize.global('simulator.simulate') }}
          </SFButton>
        </div>

        <div class="mt-5 grid grid-cols-3 gap-3.5">
          <SFSelect ref="floor-ref" v-model="floor" :label="localize('floor')" :options="floorOptions" search class="col-span-2" />
          <SFNumber ref="health-ref" v-model="health" :label="localize('health')" placeholder="1 - 100" required :min="1" :max="100" :step="1" suffix="%" centered />
        </div>
        <SFCheckbox ref="attacked-ref" v-model="attackedToday" :label="localize('attacked_today')" class="mt-3.5" />

        <div class="mt-7 border-t border-line pt-3.5 transition-opacity" :class="{ 'opacity-50': isOutdated }">
          <SFParagraph v-if="!summary" type="muted" class="py-5 text-center">{{ localize('empty') }}</SFParagraph>
          <div v-else-if="!summary.beatable" class="flex flex-col gap-1 py-5 text-center">
            <SFParagraph class="font-bold text-danger">{{ localize('not_beatable') }}</SFParagraph>
            <SFParagraph type="muted" size="sm">{{ localize('damage', { min: formatDamage(summary.damage.min), max: formatDamage(summary.damage.max), average: formatDamage(summary.damage.average) }) }}</SFParagraph>
          </div>
          <template v-else>
            <div class="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-line bg-line">
              <div v-for="name in weekdays" :key="name" class="bg-black/15 py-1.5 text-center text-xs font-bold text-muted">{{ name }}</div>
              <template v-for="cell in summary.cells" :key="cell.key">
                <div v-if="cell.type === 'filler'" class="h-[58px] bg-surface px-2 py-1.5 text-xs font-bold text-faint max-sm:h-12">{{ cell.label }}</div>
                <div v-else class="relative flex h-[58px] flex-col justify-between bg-surface px-2 py-1.5 max-sm:h-12" :style="{ backgroundImage: `linear-gradient(rgb(255 165 0 / ${0.06 + 0.5 * cell.chance}), rgb(255 165 0 / ${0.06 + 0.5 * cell.chance}))` }">
                  <span class="flex justify-between gap-1 text-xs font-bold">
                    <span class="whitespace-nowrap text-body">{{ cell.label }}</span>
                    <span class="text-2xs text-danger max-sm:hidden">{{ Math.round(100 * cell.health.average) }}%</span>
                  </span>
                  <span class="text-right text-sm font-bold text-white max-sm:text-xs">{{ formatChance(cell.chance) }}</span>
                  <span class="absolute inset-x-0 bottom-0 h-[3px] bg-black/35">
                    <span class="absolute inset-y-0 left-0 bg-[#dc2626]/50" :style="{ width: `${100 * cell.health.max}%` }" />
                    <span class="absolute inset-y-0 left-0 bg-[#dc2626]" :style="{ width: `${100 * cell.health.min}%` }" />
                  </span>
                </div>
              </template>
            </div>
          </template>
        </div>
      </div>
    </div>

    <template #footer-left>
      <SimulatorDebugLink />
    </template>

    <template #footer-right>
      <PageFooterLinks />
    </template>
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFNumber from '@library/SFNumber.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { currentLocale, useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { useToast } from '@utils/toasts'
import { copyJson, formatDuration, getClassImageUrl, getValueAtPath, setValueAtPath, useSubmit } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import { PlayerModel } from '~/core/models/player'
import { ModelUtils } from '~/core/models/utils'
import { SELF_PROFILE } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import { type PlayerPortalState } from '~/data/dungeon-helper'
import { type Cheats } from '~/integration/cheats'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import EquipmentEditor from '~/sim/components/EquipmentEditor.vue'
import PlayerEditor from '~/sim/components/PlayerEditor.vue'
import SimulatorDebug from '~/sim/components/SimulatorDebug.vue'
import SimulatorDebugLink from '~/sim/components/SimulatorDebugLink.vue'
import SimulatorPasteTarget from '~/sim/components/SimulatorPasteTarget.vue'
import SimulatorSettings from '~/sim/components/SimulatorSettings.vue'
import { createPortalBoss, getPortalFloorName, PORTAL_BOSSES } from '~/sim/data/portal'
import { isSimulatorDebug, preparePlayerData, type SimulatorLogTarget } from '~/sim/debug'
import { applyEquipmentSwaps, createCharacterState, LIFE_POTION_TYPE, type CharacterState, type EquipmentSwaps } from '~/sim/equipment'
import { usePortalSimulator } from '~/sim/portal'

defineOptions({
  name: 'PortalPage'
})

type PortalDamage = {
  min: number
  max: number
  average: number
}

type PortalBossHealth = {
  average: number
  min: number
  max: number
}

type PortalOutcome = {
  wins: number[]
  bossHealths: PortalBossHealth[]
  damage: PortalDamage
  iterations: number
  healFirst: boolean
  start: Date
  snapshot: string
}

type PortalCell =
  | {
      type: 'filler'
      key: string
      label: string
    }
  | {
      type: 'day'
      key: string
      label: string
      chance: number
      health: PortalBossHealth
    }

type PortalSummary = {
  beatable: boolean
  damage: PortalDamage
  cells: PortalCell[]
}

const localize = useLocalize('portal')

const portalSimulator = usePortalSimulator()

const floor = ref('1')
const health = ref<number | null>(100)
const attackedToday = ref(false)

const outcome = shallowRef<PortalOutcome | null>(null)

const source = shallowRef<PlayerModel | null>(null)
const swaps = shallowRef<EquipmentSwaps>({})
const characterState = shallowRef<CharacterState>(createCharacterState(new PlayerModel()))

const editor = useTemplateRef('editor-ref')
const settings = useTemplateRef('settings-ref')

const isValid = useComponentValidation(editor, useTemplateRef('floor-ref'), useTemplateRef('health-ref'), useTemplateRef('attacked-ref'), settings)

const { submit: simulate, isSubmitting: isSimulating } = useSubmit(async () => {
  if (!settings.value) return

  const instances = Math.max(1, settings.value.threads)
  const iterations = Math.max(1, settings.value.iterations)

  await runSimulation(instances, iterations)
})

const { submit: runLogged, isSubmitting: isLogging } = useSubmit(async (target: SimulatorLogTarget) => {
  await runSimulation(1, 10, target)
})

const synchronization = useGameSynchronization({
  snapshot: (player) => [ModelUtils.toSimulatorData(player), player.Dungeons.PlayerState, player.Inventory, new Date().toDateString()],
  onChange: synchronizePlayer,
  fields: () => [health.value, attackedToday.value],
  afterChange: updateOutcome,
  afterChangeDebounce: 1000,
  isBusy: () => isSimulating.value || isLogging.value
})

const floorOptions = computed<SelectOption[]>(() => PORTAL_BOSSES.map((boss) => ({ value: String(boss.pos), label: `${getPortalFloorName(boss.pos)} ${localize.global(`monsters.${boss.id}`)}`, image: getClassImageUrl(boss.class), imagePosition: 'right' })))

const editedPlayer = computed((): PlayerModel | null => (editor.value?.isValid ? editor.value.read() : null))

const inputSnapshot = computed(() => JSON.stringify([editedPlayer.value, floor.value, health.value, attackedToday.value]))

const isOutdated = computed(() => outcome.value !== null && outcome.value.snapshot !== inputSnapshot.value)

const weekdays = computed(() => {
  const format = new Intl.DateTimeFormat(getDateLocale(), { weekday: 'short' })

  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)))
})

const summary = computed((): PortalSummary | null => {
  const current = outcome.value

  if (!current) return null

  const monthFormat = new Intl.DateTimeFormat(getDateLocale(), { day: 'numeric', month: 'short' })

  const offset = current.healFirst ? 1 : 0
  const getDate = (days: number) => new Date(current.start.getFullYear(), current.start.getMonth(), current.start.getDate() + days)

  let won = 0
  let last = current.wins.length

  const chances = current.wins.map((count, index) => {
    won += count

    const chance = won / current.iterations

    if (last === current.wins.length && chance >= 0.99) {
      last = index + 1
    }

    return chance
  })

  const cells: PortalCell[] = []
  const firstDate = getDate(offset)
  const fillers = (firstDate.getDay() + 6) % 7

  for (let index = fillers; index > 0; index--) {
    cells.push({ type: 'filler', key: `filler-${index}`, label: String(getDate(offset - index).getDate()) })
  }

  chances.slice(0, last).forEach((chance, index) => {
    const date = getDate(offset + index)

    cells.push({ type: 'day', key: `day-${index}`, label: date.getDate() === 1 ? monthFormat.format(date) : String(date.getDate()), chance, health: current.bossHealths[index] })
  })

  while (cells.length % 7 !== 0) {
    cells.push({ type: 'filler', key: `end-${cells.length}`, label: '' })
  }

  return {
    beatable: chances[chances.length - 1] >= 0.5,
    damage: current.damage,
    cells
  }
})

function getDateLocale() {
  return currentLocale.value === 'ch' ? 'de-CH' : currentLocale.value
}

function formatDamage(damage: number) {
  return Number((100 * damage).toFixed(1))
}

function formatChance(chance: number) {
  if (chance > 0 && chance < 0.001) {
    return '<0.1%'
  } else if (chance >= 0.9995 && chance < 1) {
    return '99.9%'
  } else {
    return `${Number((100 * chance).toFixed(1))}%`
  }
}

function listOwnPlayers() {
  return DatabaseManager.getLatestPlayers(true)
}

function insertPlayer(entry: PlayerModel, cheats?: Cheats) {
  fillPlayer(entry)

  // Cheats are applied on top of the raw data the swap rebuilds from, so the two can not be combined
  source.value = cheats || !entry.Inventory ? null : entry

  characterState.value = createCharacterState(entry)

  if (entry.Dungeons.PlayerState) {
    fillPortal(entry.Dungeons.Player, entry.Dungeons.PlayerState)
  }
}

function synchronizePlayer(entry: PlayerModel, previous: PlayerModel | null) {
  const pickedFloor = floor.value

  insertPlayer(entry)

  if (entry.Identifier === previous?.Identifier && entry.Dungeons.Player === previous.Dungeons.Player) {
    floor.value = pickedFloor
  }
}

async function updateOutcome() {
  if (!outcome.value) return

  await simulate()
}

function fillPortal(floorsBeaten: number, state: PlayerPortalState) {
  const days = getDaysSince(state.Day)

  floor.value = String(Math.min(Math.max(floorsBeaten, 0) + 1, PORTAL_BOSSES.length))
  health.value = state.Day === 0 ? 100 : Math.min(100, state.Health + 10 * days)
  attackedToday.value = days === 0
}

function getDaysSince(dayOfYear: number) {
  const today = new Date()
  const year = today.getFullYear()
  const todayOfYear = (Date.UTC(year, today.getMonth(), today.getDate()) - Date.UTC(year, 0, 0)) / 86400000

  if (dayOfYear <= todayOfYear) {
    return todayOfYear - dayOfYear
  } else {
    return todayOfYear + (Date.UTC(year, 0, 0) - Date.UTC(year - 1, 0, 0)) / 86400000 - dayOfYear
  }
}

function fillPlayer(data: unknown) {
  source.value = null
  swaps.value = {}

  editor.value?.fill(data)
}

function copyPlayer(player: PlayerModel) {
  void copyJson(player)
}

function fillFromPaste(value: unknown) {
  try {
    if (Array.isArray(value)) {
      fillPlayer(preparePlayerData(value[0]))

      synchronization.pause()
    } else if (typeof value === 'object') {
      fillPlayer(preparePlayerData(value))

      synchronization.pause()
    }
  } catch (e) {
    console.info(e)
  }
}

function changeItemView(open: boolean) {
  if (open && editor.value) {
    applySwaps(swaps.value, withLifePotion(characterState.value, editor.value.read()))
  }
}

function withLifePotion(state: CharacterState, fighter: PlayerModel | null) {
  const size = fighter?.Potions?.Life ?? 0
  const free = state.potions.findIndex((potion) => potion.type === 0)
  if (!size || free === -1 || state.potions.some((potion) => potion.type === LIFE_POTION_TYPE)) return state

  return { ...state, potions: state.potions.map((potion, index) => (index === free ? { type: LIFE_POTION_TYPE, size } : potion)) }
}

const REBUILD_PATHS = ['Level', 'Fortress.Gladiator', 'Dungeons.Player', 'Dungeons.Group']

function applySwaps(entries: EquipmentSwaps, character: CharacterState) {
  const player = source.value
  if (!player || !editor.value) return

  swaps.value = entries
  characterState.value = character

  const current = editor.value.read()
  const rebuilt = applyEquipmentSwaps(player, [entries], character)

  for (const path of REBUILD_PATHS) {
    setValueAtPath(rebuilt, path, getValueAtPath(current, path))
  }

  editor.value.fill(rebuilt)
}

function changeEquipment(entries: EquipmentSwaps, character: CharacterState) {
  synchronization.pause()

  applySwaps(entries, character)
}

async function runSimulation(instances: number, iterations: number, log?: SimulatorLogTarget) {
  if (!isValid.value || !editor.value) return

  const player = new PlayerModel()

  editor.value.read(player)

  const snapshot = inputSnapshot.value
  const healFirst = attackedToday.value
  const boss = PORTAL_BOSSES[Number(floor.value) - 1]

  const result = await portalSimulator.simulate({ player, boss: createPortalBoss(boss), health: (health.value ?? 100) / 100, healFirst }, { instances, iterations }, log)

  if (!result) return

  useToast({ title: localize.global('simulator.toast.title'), message: localize.global('simulator.toast.message', { duration: formatDuration(result.duration) }) })

  outcome.value = { wins: result.wins, bossHealths: result.bossHealths, damage: result.damage, iterations: result.iterations, healFirst, start: new Date(), snapshot }
}
</script>
