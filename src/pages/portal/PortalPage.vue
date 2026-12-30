<template>
  <Page>
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <StatisticsIntegration v-if="!synchronization.isActive" type="players" :profile="SELF_PROFILE" :scope="() => DatabaseManager.getLatestPlayers(true)" cheats @select="insertPlayer" />
      <span v-if="isSimulatorDebug" class="mx-1.5 h-5 w-px bg-tint-strong" />
      <SimulatorDebug logs @log="runLogged" />
    </template>

    <div class="fixed inset-0 -z-10 bg-[url(/res/backgrounds/solo_portal.webp)] bg-cover bg-center" />

    <SimulatorPasteTarget class="bg-page/66 text-[#a9d1ce]!" @paste="fillFromPaste" />

    <div class="grid items-start gap-5 md:grid-cols-2">
      <GlassPane>
        <PlayerEditor ref="editor-ref" plain name-readonly :equipment="source !== null" @copy="copyPlayer" @change="synchronization.pause" @view="changeItemView">
          <template #equipment>
            <EquipmentEditor v-if="source" :source="source" :index="0" :swaps="swaps" :character="characterState" @change="changeEquipment" />
          </template>
        </PlayerEditor>
      </GlassPane>

      <div class="flex min-w-0 flex-col gap-5">
        <GlassPane class="p-4 max-sm:p-3">
          <div class="grid grid-cols-3 gap-3.5">
            <SFSelect ref="floor-ref" v-model="floor" :label="localize('floor')" :options="floorOptions" search class="col-span-2" />
            <SFNumber ref="health-ref" v-model="health" :label="localize('health')" placeholder="1 - 100" required :min="1" :max="100" :step="1" suffix="%" centered />
          </div>
          <SFCheckbox ref="attacked-ref" v-model="attackedToday" :label="localize('attacked_today')" class="mt-3.5" />
          <div class="mt-4 grid grid-cols-16 items-center gap-3.5 border-t border-line pt-4">
            <SimulatorSettings ref="settings-ref" storage-key="portal_sim" :default-threads="4" :default-iterations="10000" class="col-span-16 sm:col-span-7" />
            <SFButton block :disabled="isSimulating ? 'loading' : isLogging || !isValid" class="col-span-16 sm:col-span-9" @click="simulate">
              {{ localize.global('general.simulate') }}
            </SFButton>
          </div>
        </GlassPane>

        <GlassPane class="overflow-hidden">
          <SFParagraph v-if="!result" class="py-8 text-center text-white/75!">{{ localize('empty') }}</SFParagraph>
          <PortalCalendar v-else :result="result" class="transition-opacity" :class="{ 'opacity-50': isOutdated }" />
        </GlassPane>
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
import { useLocalize } from '@utils/localization'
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
import GlassPane from '~/pages/components/GlassPane.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import EquipmentEditor from '~/sim/components/EquipmentEditor.vue'
import PlayerEditor from '~/sim/components/PlayerEditor.vue'
import PortalCalendar from '~/sim/components/PortalCalendar.vue'
import SimulatorDebug from '~/sim/components/SimulatorDebug.vue'
import SimulatorDebugLink from '~/sim/components/SimulatorDebugLink.vue'
import SimulatorPasteTarget from '~/sim/components/SimulatorPasteTarget.vue'
import SimulatorSettings from '~/sim/components/SimulatorSettings.vue'
import { createPortalBoss, getPortalFloorName, PORTAL_BOSSES } from '~/sim/data/portal'
import { isSimulatorDebug, preparePlayerData, type SimulatorLogTarget } from '~/sim/debug'
import { applyEquipmentSwaps, createCharacterState, LIFE_POTION_TYPE, type CharacterState, type EquipmentSwaps } from '~/sim/equipment'
import { usePortalSimulator, type PortalFight, type PortalResult } from '~/sim/portal'

defineOptions({
  name: 'PortalPage'
})

const localize = useLocalize('portal')

const portalSimulator = usePortalSimulator()

const floor = ref('1')
const health = ref<number | null>(100)
const attackedToday = ref(false)

const result = shallowRef<PortalResult | null>(null)
const simulatedSnapshot = ref('')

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
  afterChange: updateResult,
  afterChangeDebounce: 1000,
  isBusy: () => isSimulating.value || isLogging.value
})

const floorOptions = computed<SelectOption[]>(() => PORTAL_BOSSES.map((boss) => ({ value: String(boss.pos), label: `${getPortalFloorName(boss.pos)} ${localize.global(`monsters.${boss.id}`)}`, image: getClassImageUrl(boss.class), imagePosition: 'right' })))

const editedPlayer = computed((): PlayerModel | null => (editor.value?.isValid ? editor.value.read() : null))

const inputSnapshot = computed(() => JSON.stringify([editedPlayer.value, floor.value, health.value, attackedToday.value]))

const isOutdated = computed(() => result.value !== null && simulatedSnapshot.value !== inputSnapshot.value)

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

async function updateResult() {
  if (!result.value) return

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

  const fight: PortalFight = {
    members: [
      {
        player,
        attackedToday: attackedToday.value
      }
    ],
    boss: createPortalBoss(PORTAL_BOSSES[Number(floor.value) - 1]),
    bossHealth: (health.value ?? 100) / 100
  }

  const simulation = await portalSimulator.simulate(fight, { instances, iterations }, log)

  if (!simulation) return

  useToast({ title: localize.global('simulator.toast.title'), message: localize.global('simulator.toast.message', { duration: formatDuration(simulation.duration) }) })

  result.value = simulation.result
  simulatedSnapshot.value = snapshot
}
</script>
