<template>
  <Page>
    <template #nav-left>
      <CharacterSynchronization v-if="synchronization.isAvailable" :synchronization="synchronization" />
      <StatisticsIntegration v-if="!synchronization.isActive" type="guilds" :profile="HYDRA_PROFILE" :scope="listCompleteGroups" @select="fillFromGroup" />
    </template>

    <SimulatorPasteTarget @paste="fillFromPaste" />

    <div class="grid gap-7 md:grid-cols-2">
      <div class="flex flex-col gap-2">
        <div class="flex flex-col gap-3.5 rounded-md border border-line bg-surface p-2">
          <div class="grid grid-cols-2 gap-3.5">
            <SFNumber ref="player-count-ref" v-model="playerCount" :label="localize('player_count')" placeholder="10 - 50" required :min="10" :max="50" :step="1" centered />
            <SFNumber ref="level-ref" v-model="level" :label="localize.global('general.level')" placeholder="1 - 600" required :min="1" :max="600" :step="1" centered />
          </div>
          <div class="grid grid-cols-5 gap-3.5">
            <SFNumber ref="main-ref" v-model="main" :label="localize('main')" required :min="1" :step="1" centered />
            <SFNumber ref="side1-ref" v-model="side1" :label="localize('side1')" required :min="1" :step="1" centered />
            <SFNumber ref="side2-ref" v-model="side2" :label="localize('side2')" required :min="1" :step="1" centered />
            <SFNumber ref="constitution-ref" v-model="constitution" :label="localize.global('general.attribute4')" required :min="1" :step="1" centered />
            <SFNumber ref="luck-ref" v-model="luck" :label="localize.global('general.attribute5')" required :min="1" :step="1" centered />
          </div>
        </div>
        <div class="rounded-md border border-line bg-surface p-2">
          <SFSelect ref="hydra-ref" v-model="hydra" :label="localize('hydra')" :options="hydraOptions" search required />
        </div>
      </div>

      <div>
        <div class="grid grid-cols-2 gap-3.5">
          <SimulatorSettings ref="settings-ref" storage-key="hydra_sim" :default-threads="4" :default-iterations="10000" />
          <SFButton variant="outline" block :disabled="isSimulating ? 'loading' : !isValid" @click="simulate">
            {{ localize.global('general.simulate') }}
          </SFButton>
        </div>
        <hr class="my-5 border-y border-line" />
        <div class="flex items-center justify-center px-3.5 transition-opacity" :class="{ 'opacity-50': isOutdated }">
          <div v-for="result in results" :key="result.pet.Class" class="m-2 flex-[1_1_32%]" :class="{ 'opacity-60': result.score === 0 }">
            <SFHeading level="5" class="mb-3.5 text-center leading-tight">
              <img :src="getClassImageUrl(result.pet.Class)" alt="" class="-mt-5 -mb-3 -ml-3 inline-block w-[72px]" />
              {{ ((100 * result.score) / result.iterations).toFixed(2) }}%
            </SFHeading>
            <hr class="my-2 border-y border-line" />
            <SFParagraph class="px-1">
              <span class="text-2xs">&Delta;</span>
              {{ localize('result.health', { health: Math.trunc(100 * Math.max(0, result.avg_health / result.hydra.Health)) }) }}
            </SFParagraph>
            <SFParagraph class="px-1">
              <span class="text-2xs">&Delta;</span>
              {{ localize(`result.fights_${Math.ceil(result.avg_fights) > 1 ? 'multiple' : 'single'}`, { count: Math.ceil(result.avg_fights) }) }}
            </SFParagraph>
          </div>
        </div>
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
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFHeading from '@library/SFHeading.vue'
import SFNumber from '@library/SFNumber.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFSelect from '@library/SFSelect.vue'
import { useLocalize } from '@utils/localization'
import { useGameSynchronization } from '@utils/synchronization'
import { useToast } from '@utils/toasts'
import { compact, dig, formatDuration, getClassImageUrl, sliceLength, sortDescending, sum, useSubmit } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import { type GroupModel } from '~/core/models/group'
import { PlayerModel } from '~/core/models/player'
import { HYDRA_PROFILE } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import CharacterSynchronization from '~/integration/CharacterSynchronization.vue'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import SimulatorPasteTarget from '~/sim/components/SimulatorPasteTarget.vue'
import SimulatorSettings from '~/sim/components/SimulatorSettings.vue'
import { HYDRA_MAP } from '~/sim/data/hydra'
import { useHydraSimulator } from '~/sim/hydra'
import { CONFIG } from '~/sim/workers/base'
import type { HydraResult } from '~/sim/workers/hydra'

defineOptions({
  name: 'HydraPage'
})

type EditorValues = {
  hydra: number
  playerCount: number | null
  level: number | null
  main: number | null
  side1: number | null
  side2: number | null
  constitution: number | null
  luck: number | null
}

// By class ID minus one
const ATTRIBUTE_MAP = CONFIG.classes().map((data) => PlayerModel.ATTRIBUTE_ORDER_BY_ATTRIBUTE[data.Attribute])

const localize = useLocalize('hydra')

const hydraSimulator = useHydraSimulator()

const playerCount = ref<number | null>(null)
const level = ref<number | null>(null)
const main = ref<number | null>(null)
const side1 = ref<number | null>(null)
const side2 = ref<number | null>(null)
const constitution = ref<number | null>(null)
const luck = ref<number | null>(null)
const hydra = ref('1')

const results = shallowRef<HydraResult[]>([])
const resultsSnapshot = ref('')

let guildHydra = ''

const settings = useTemplateRef('settings-ref')

const isValid = useComponentValidation(useTemplateRef('player-count-ref'), useTemplateRef('level-ref'), useTemplateRef('main-ref'), useTemplateRef('side1-ref'), useTemplateRef('side2-ref'), useTemplateRef('constitution-ref'), useTemplateRef('luck-ref'), useTemplateRef('hydra-ref'), settings)

const { submit: simulate, isSubmitting: isSimulating } = useSubmit(runSimulation)

const synchronization = useGameSynchronization({
  snapshot: (player) => [player.Identifier, groupToData(player.Group.Group)],
  onChange: fillFromPlayer,
  fields: () => [playerCount.value, level.value, main.value, side1.value, side2.value, constitution.value, luck.value]
})

const hydraOptions = computed(() => Object.entries(HYDRA_MAP).map(([id, data]) => ({ value: id, label: localize.global(`monsters.${1299 + Number(id)}`), image: getClassImageUrl(data.class) })))

const inputSnapshot = computed(() => JSON.stringify([playerCount.value, level.value, main.value, side1.value, side2.value, constitution.value, luck.value, hydra.value]))

const isOutdated = computed(() => results.value.length > 0 && resultsSnapshot.value !== inputSnapshot.value)

function getHydraData() {
  const data = HYDRA_MAP[Number(hydra.value)]

  return {
    Armor: data.armor,
    Level: data.level,
    Class: data.class,
    Strength: {
      Total: data.str
    },
    Dexterity: {
      Total: data.dex
    },
    Intelligence: {
      Total: data.int
    },
    Constitution: {
      Total: data.con
    },
    Luck: {
      Total: data.lck
    },
    Items: {
      Wpn1: {
        DamageMin: data.min,
        DamageMax: data.max
      },
      Wpn2: {
        DamageMin: data.min,
        DamageMax: data.max
      }
    },
    Health: data.health
  }
}

function getMainOrSideAttribute(attribute: MainAttribute, classId: CharacterClass) {
  return [main.value, side1.value, side2.value][ATTRIBUTE_MAP[classId - 1].indexOf(attribute)] ?? 0
}

function getPlayerData(classId: CharacterClass) {
  const playerLevel = level.value ?? 0

  return {
    Level: playerLevel,
    Class: classId,
    Armor: playerLevel * CONFIG.fromID(classId).MaximumDamageReduction,
    Strength: {
      Total: getMainOrSideAttribute('Strength', classId)
    },
    Dexterity: {
      Total: getMainOrSideAttribute('Dexterity', classId)
    },
    Intelligence: {
      Total: getMainOrSideAttribute('Intelligence', classId)
    },
    Constitution: {
      Total: constitution.value ?? 0
    },
    Luck: {
      Total: luck.value ?? 0
    },
    Attacks: playerCount.value ?? 0
  }
}

function playersToData(players: PlayerModel[], hydraId?: number): EditorValues {
  const sortedPlayers = sortDescending(players, (player) => Number(dig(player, ATTRIBUTE_MAP[player.Class - 1][0], 'Total')))
  const hydraPlayers = sliceLength(sortedPlayers, 0, 25)

  const getAttributeSum = (index: number) => Math.ceil(sum(hydraPlayers.map((player) => Number(dig(player, ATTRIBUTE_MAP[player.Class - 1][index], 'Total')))) / 10)

  return {
    hydra: hydraId || Number(hydra.value),
    playerCount: players.length,
    level: Math.min(Math.trunc(sum(hydraPlayers.map((player) => player.Level)) / 25), 600),
    constitution: Math.ceil(sum(hydraPlayers.map((player) => Number(dig(player, 'Constitution', 'Total')))) / 10),
    luck: Math.ceil(sum(hydraPlayers.map((player) => Number(dig(player, 'Luck', 'Total')))) / 10),
    main: getAttributeSum(0),
    side1: getAttributeSum(1),
    side2: getAttributeSum(2)
  }
}

function groupToData(group: GroupModel | undefined): EditorValues {
  if (!group?.PetClass) {
    return {
      hydra: 1,
      playerCount: group?.MembersTotal ?? null,
      level: null,
      main: null,
      side1: null,
      side2: null,
      constitution: null,
      luck: null
    }
  }

  const order = ATTRIBUTE_MAP[group.PetClass - 1]

  const attributes = {
    Strength: group.PetStrength,
    Dexterity: group.PetDexterity,
    Intelligence: group.PetIntelligence
  }

  return {
    hydra: group.Hydra + 1,
    playerCount: group.MembersTotal,
    level: Math.min(group.Pet, 600),
    main: attributes[order[0]],
    side1: attributes[order[1]],
    side2: attributes[order[2]],
    constitution: group.PetConstitution,
    luck: group.PetLuck
  }
}

function fill(values: EditorValues) {
  hydra.value = String(values.hydra)
  playerCount.value = values.playerCount
  level.value = values.level
  main.value = values.main
  side1.value = values.side1
  side2.value = values.side2
  constitution.value = values.constitution
  luck.value = values.luck
}

function fillFromPlayer(player: PlayerModel) {
  const values = groupToData(player.Group.Group)
  const currentHydra = `${player.Identifier}/${values.hydra}`

  if (currentHydra === guildHydra) {
    values.hydra = Number(hydra.value)
  }

  guildHydra = currentHydra

  fill(values)
}

function listCompleteGroups() {
  return compact(Object.values(DatabaseManager.Groups).map((group) => group.List.filter((entry) => entry.MembersTotal === entry.MembersPresent && entry.MembersTotal >= 10)[0]))
}

function fillFromGroup(group: GroupModel) {
  fill(playersToData(compact(group.Members.map((identifier) => DatabaseManager.getPlayer(identifier, group.Timestamp))), (group.Hydra || 0) + 1))
}

function isPlayerList(value: unknown): value is PlayerModel[] {
  return Array.isArray(value)
}

function fillFromPaste(value: unknown) {
  try {
    if (isPlayerList(value)) {
      fill(playersToData(value))
    }
  } catch (e) {
    console.info(e)
  }
}

async function runSimulation() {
  if (!settings.value) return

  const instances = Math.max(1, settings.value.threads)
  const iterations = Math.max(1, settings.value.iterations)
  const snapshot = inputSnapshot.value

  const hydraData = getHydraData()
  const pets = ([1, 2, 3] as const).map((classId) => getPlayerData(classId))

  const result = await hydraSimulator.simulate(hydraData, pets, { instances, iterations })

  if (!result) return

  useToast({ title: localize.global('simulator.toast.title'), message: localize.global('simulator.toast.message', { duration: formatDuration(result.duration) }) })

  results.value = result.results
  resultsSnapshot.value = snapshot
}
</script>
