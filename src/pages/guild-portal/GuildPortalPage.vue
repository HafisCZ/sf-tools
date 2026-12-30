<template>
  <Page width="1703px">
    <template #nav-left>
      <StatisticsIntegration type="guilds" :profile="HYDRA_PROFILE" :scope="listCompleteGroups" @select="insertGroup" />
      <span v-if="isSimulatorDebug" class="mx-1.5 h-5 w-px bg-tint-strong" />
      <SimulatorDebug logs @log="runLogged" />
    </template>

    <div class="fixed inset-0 -z-10 bg-[url(/res/backgrounds/guild_portal.webp)] bg-cover bg-center" />

    <SimulatorPasteTarget use-drag-drop class="invisible" @paste="handlePaste" />

    <div class="grid items-start gap-5 md:grid-cols-2 md:max-xl:grid-rows-[auto_1fr] xl:grid-cols-3">
      <GlassPane>
        <div class="grid grid-cols-16 items-center gap-3.5 border-b border-line p-4 max-sm:p-3">
          <SFButton variant="outline" block class="col-span-5" :disabled="!isEditorValid" @click="addPlayer">
            {{ localize.global('simulator.add') }}
          </SFButton>
          <div class="col-span-5">
            <SFButton v-if="selectedIndex >= 0" variant="outline" block :disabled="!isEditorValid" @click="savePlayer">
              {{ localize.global('dialog.shared.save') }}
            </SFButton>
          </div>
          <div class="col-span-6 flex justify-end gap-2">
            <SFTooltip :content="localize.global('simulator.clipboard.paste_mode')">
              <SFButton variant="outline" icon class="size-9.5" :aria-label="localize.global('simulator.clipboard.paste_mode')" :aria-pressed="pasteMode" :class="{ 'bg-accent text-black': pasteMode }" @click="pasteMode = !pasteMode">
                <SFIcon name="paste" />
              </SFButton>
            </SFTooltip>
            <SFTooltip :content="localize.global('simulator.clipboard.copy_all')">
              <SFButton variant="outline" icon class="size-9.5" :aria-label="localize.global('simulator.clipboard.copy_all')" @click="copyAll">
                <SFIcon name="copy" />
              </SFButton>
            </SFTooltip>
          </div>
        </div>

        <PlayerEditor ref="editor-ref" plain @copy="copyPlayer" />
      </GlassPane>

      <GlassPane class="overflow-hidden max-md:order-last md:max-xl:row-span-2">
        <SFTable dense plain class="px-1.5 md:max-h-[calc(100dvh-134px)] md:overflow-y-auto md:[scrollbar-gutter:stable]">
          <template #header>
            <SFTableRow>
              <SFTableHeader align="center" class="w-12 min-w-12 max-sm:hidden">#</SFTableHeader>
              <SFTableHeader class="w-full">{{ localize.global('general.player') }}</SFTableHeader>
              <SFTableHeader align="right">{{ localize('damage') }}</SFTableHeader>
              <SFTableHeader align="center">
                <SFCheckbox v-model="allAttacked" class="items-center" :aria-label="localize.global('portal.attacked_today')" :indeterminate="someAttacked" />
              </SFTableHeader>
              <SFTableHeader />
            </SFTableRow>
          </template>
          <SFTableRow
            v-for="(entry, position) in players"
            :key="entry.index"
            tabindex="0"
            class="cursor-pointer outline-none"
            :class="[entry.index === selectedIndex ? 'bg-tint-strong' : 'hover:bg-tint focus-visible:bg-tint', { 'opacity-50': entry.inactive }]"
            @click="(event: MouseEvent) => handleRowClick(event, entry)"
            @keydown="(event: KeyboardEvent) => handleRowKeydown(event, entry)"
          >
            <SFTableCell align="center" class="max-sm:hidden">{{ position + 1 }}</SFTableCell>
            <SFTableCell class="w-full max-w-0">
              <div class="flex items-center gap-2.5">
                <img :src="getClassImageUrl(entry.player.Class)" :alt="localize.global(`general.class${entry.player.Class}`)" class="size-8 shrink-0" />
                <div class="min-w-0">
                  <div class="truncate font-bold">{{ entry.player.Name }}</div>
                  <div class="text-xs text-muted sm:truncate">{{ entry.inactive ? localize('level_inactive', { level: entry.player.Level }) : localize.global('general.level_value', { level: entry.player.Level }) }}</div>
                </div>
              </div>
            </SFTableCell>
            <SFTableCell align="right" :class="{ 'text-muted': isOutdated || !hasDamage(entry) }">{{ formatDamage(entry) }}</SFTableCell>
            <SFTableCell align="center">
              <SFCheckbox class="items-center" :aria-label="localize.global('portal.attacked_today')" :model-value="entry.attackedToday" :inert="entry.inactive" @update:model-value="(attackedToday: boolean) => updatePlayer(entry, { attackedToday })" />
            </SFTableCell>
            <SFTableCell align="center">
              <div class="flex">
                <SFButton variant="ghost" size="sm" icon class="hover:text-accent focus-visible:text-accent" :aria-pressed="entry.inactive" @click="updatePlayer(entry, { inactive: !entry.inactive })">
                  <SFIcon name="calendar-xmark" />
                </SFButton>
                <SFButton variant="ghost" size="sm" icon class="hover:text-danger focus-visible:text-danger" @click="removePlayer(entry)">
                  <SFIcon name="trash-can" />
                </SFButton>
              </div>
            </SFTableCell>
          </SFTableRow>
          <SFTableRow v-if="players.length === 0">
            <SFTableCell colspan="5">
              <div class="flex h-9 items-center justify-center rounded border border-dashed border-line text-xs text-muted">{{ localize('no_members') }}</div>
            </SFTableCell>
          </SFTableRow>
        </SFTable>
      </GlassPane>

      <div class="flex min-w-0 flex-col gap-5">
        <GlassPane class="p-4 max-sm:p-3">
          <div class="grid grid-cols-3 gap-3.5">
            <SFSelect ref="floor-ref" v-model="floor" :label="localize.global('portal.floor')" :options="floorOptions" search class="col-span-2" />
            <SFNumber ref="health-ref" v-model="health" :label="localize.global('portal.health')" placeholder="1 - 100" required :min="1" :max="100" :step="1" suffix="%" centered />
          </div>
          <div class="mt-4 grid grid-cols-16 items-center gap-3.5 border-t border-line pt-4">
            <SimulatorSettings ref="settings-ref" storage-key="guild_portal_sim" :default-threads="4" :default-iterations="50000" class="col-span-16 sm:col-span-7" />
            <SFButton block :disabled="isSimulating ? 'loading' : isLogging || !canSimulate" class="col-span-16 sm:col-span-9" @click="simulate">
              {{ localize.global('general.simulate') }}
            </SFButton>
          </div>
        </GlassPane>

        <GlassPane class="overflow-hidden">
          <SFParagraph v-if="!result" class="py-8 text-center text-white/75!">{{ localize('empty') }}</SFParagraph>
          <PortalCalendar v-else guild :result="result" class="transition-opacity" :class="{ 'opacity-50': isOutdated }" />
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
import SFIcon from '@library/SFIcon.vue'
import SFNumber from '@library/SFNumber.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFSelect from '@library/SFSelect.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableHeader from '@library/SFTableHeader.vue'
import SFTableRow from '@library/SFTableRow.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useToast } from '@utils/toasts'
import { compact, copyJson, formatDuration, getClassImageUrl, sortDescending, useSubmit } from '@utils/utils'
import { useComponentValidation } from '@utils/validations'
import { type GroupModel } from '~/core/models/group'
import { type PlayerModel } from '~/core/models/player'
import { ModelUtils, type SimulatorData } from '~/core/models/utils'
import { HYDRA_PROFILE } from '~/core/profiles'
import { DatabaseManager } from '~/data/database-manager'
import StatisticsIntegration from '~/integration/StatisticsIntegration.vue'
import GlassPane from '~/pages/components/GlassPane.vue'
import PageFooterLinks from '~/pages/components/PageFooterLinks.vue'
import Page from '~/pages/Page.vue'
import PlayerEditor from '~/sim/components/PlayerEditor.vue'
import PortalCalendar from '~/sim/components/PortalCalendar.vue'
import SimulatorDebug from '~/sim/components/SimulatorDebug.vue'
import SimulatorDebugLink from '~/sim/components/SimulatorDebugLink.vue'
import SimulatorPasteTarget from '~/sim/components/SimulatorPasteTarget.vue'
import SimulatorSettings from '~/sim/components/SimulatorSettings.vue'
import { createPortalBoss, getPortalFloorName, GUILD_PORTAL_BOSSES } from '~/sim/data/portal'
import { handleSimulatorPaste, hasClass, isSimulatorDebug, preparePlayerData, type SimulatorLogTarget } from '~/sim/debug'
import { usePortalSimulator, type PortalFight, type PortalResult } from '~/sim/portal'

defineOptions({
  name: 'GuildPortalPage'
})

type ListPlayer = {
  player: PlayerModel | SimulatorData
  attackedToday: boolean
  inactive: boolean
  index: number
}

const localize = useLocalize('guild_portal')

const portalSimulator = usePortalSimulator()

const floor = ref('1')
const health = ref<number | null>(100)

const pasteMode = ref(false)

const players = shallowRef<ListPlayer[]>([])
const selectedIndex = ref(-1)

const result = shallowRef<PortalResult | null>(null)
const damages = shallowRef(new Map<number, number>())
const simulatedSnapshot = ref('')

let nextIndex = 0

const editor = useTemplateRef('editor-ref')
const settings = useTemplateRef('settings-ref')

const isEditorValid = useComponentValidation(editor)

const isSimulationValid = useComponentValidation(settings, useTemplateRef('floor-ref'), useTemplateRef('health-ref'))

const activePlayers = computed(() => players.value.filter((entry) => !entry.inactive))

const canSimulate = computed(() => isSimulationValid.value && activePlayers.value.length > 0)

const { submit: simulate, isSubmitting: isSimulating } = useSubmit(async () => {
  if (!settings.value) return

  const instances = Math.max(1, settings.value.threads)
  const iterations = Math.max(1, settings.value.iterations)

  await runSimulation(instances, iterations)
})

const { submit: runLogged, isSubmitting: isLogging } = useSubmit(async (target: SimulatorLogTarget) => {
  if (!canSimulate.value) return

  await runSimulation(1, 10, target)
})

const floorOptions = computed<SelectOption[]>(() =>
  GUILD_PORTAL_BOSSES.map((boss) => ({
    value: String(boss.pos),
    label: `${getPortalFloorName(boss.pos)} ${localize.global(`monsters.${boss.id}`)}`,
    image: getClassImageUrl(boss.class),
    imagePosition: 'right'
  }))
)

const allAttacked = computed({
  get: () => activePlayers.value.length > 0 && activePlayers.value.every((entry) => entry.attackedToday),
  set: (attackedToday) => {
    players.value = players.value.map((entry) => (entry.inactive ? entry : { ...entry, attackedToday }))
  }
})

const someAttacked = computed(() => !allAttacked.value && activePlayers.value.some((entry) => entry.attackedToday))

const inputSnapshot = computed(() => JSON.stringify([players.value, floor.value, health.value]))

const isOutdated = computed(() => result.value !== null && simulatedSnapshot.value !== inputSnapshot.value)

function listCompleteGroups() {
  return compact(Object.values(DatabaseManager.Groups).map((group) => group.List.filter((entry) => entry.MembersTotal === entry.MembersPresent)[0]))
}

function createEntry(player: PlayerModel | SimulatorData): ListPlayer {
  return {
    player,
    attackedToday: false,
    inactive: false,
    index: nextIndex++
  }
}

function setPlayers(list: ListPlayer[]) {
  players.value = sortDescending(list, (entry) => entry.player.Level)
}

function clearEditor() {
  editor.value?.fill(undefined)

  selectedIndex.value = -1
}

function addPlayer() {
  if (!editor.value) return

  const player = editor.value.read()

  if (player.Name === '') {
    player.Name = `Player ${players.value.length + 1}`
  }

  setPlayers([createEntry(player), ...players.value])

  clearEditor()
}

function savePlayer() {
  if (!editor.value) return

  const player = editor.value.read()

  setPlayers(players.value.map((entry) => (entry.index === selectedIndex.value ? { ...entry, player } : entry)))
}

function selectPlayer(entry: ListPlayer) {
  selectedIndex.value = entry.index

  editor.value?.fill(entry.player)
}

function updatePlayer(entry: ListPlayer, changes: Partial<ListPlayer>) {
  players.value = players.value.map((item) => (item === entry ? { ...item, ...changes } : item))
}

function removePlayer(entry: ListPlayer) {
  players.value = players.value.filter((item) => item !== entry)

  if (entry.index === selectedIndex.value) {
    clearEditor()
  }
}

function handleRowClick(event: MouseEvent, entry: ListPlayer) {
  if (event.target instanceof Element && event.target.closest('button, input')) return

  selectPlayer(entry)
}

function handleRowKeydown(event: KeyboardEvent, entry: ListPlayer) {
  if (event.key === 'Enter' && event.target === event.currentTarget) {
    selectPlayer(entry)
  }
}

function hasDamage(entry: ListPlayer) {
  return !entry.inactive && damages.value.has(entry.index)
}

function formatDamage(entry: ListPlayer) {
  const damage = entry.inactive ? undefined : damages.value.get(entry.index)

  return damage === undefined ? '-' : `${(100 * damage).toFixed(1)}%`
}

function insertGroup(group: GroupModel) {
  const members = compact(group.Members.map((identifier) => DatabaseManager.getPlayer(identifier, group.Timestamp)))

  setPlayers(members.map((member) => createEntry(ModelUtils.toSimulatorData(member))))

  floor.value = String(Math.min(group.PortalFloor + 1, GUILD_PORTAL_BOSSES.length))
  health.value = Math.min(Math.max(group.PortalPercent, 1), 100)

  clearEditor()
}

function handlePaste(value: unknown) {
  try {
    const data = handleSimulatorPaste(value)

    if (Array.isArray(data)) {
      const entries = data.map((item: unknown) => createEntry(preparePlayerData(item)))

      if (pasteMode.value) {
        setPlayers([...players.value, ...entries])
      } else {
        setPlayers(entries)

        clearEditor()
      }
    } else if (hasClass(data) || (typeof data === 'object' && data !== null && 'save' in data)) {
      editor.value?.fill(preparePlayerData(data))
    }
  } catch (e) {
    console.info(e)
  }
}

function copyPlayer(player: PlayerModel) {
  void copyJson(player)
}

function copyAll() {
  void copyJson(players.value.map((entry) => ModelUtils.toSimulatorData(entry.player)))
}

async function runSimulation(instances: number, iterations: number, log?: SimulatorLogTarget) {
  const members = activePlayers.value
  const snapshot = inputSnapshot.value

  const fight: PortalFight = {
    members,
    boss: createPortalBoss(GUILD_PORTAL_BOSSES[Number(floor.value) - 1]),
    bossHealth: (health.value ?? 100) / 100
  }

  const simulation = await portalSimulator.simulate(fight, { instances, iterations }, log)

  if (!simulation) return

  useToast({ title: localize.global('simulator.toast.title'), message: localize.global('simulator.toast.message', { duration: formatDuration(simulation.duration) }) })

  result.value = simulation.result
  damages.value = new Map(members.map((entry, position) => [entry.index, simulation.result.memberDamages[position]]))
  simulatedSnapshot.value = snapshot
}
</script>
