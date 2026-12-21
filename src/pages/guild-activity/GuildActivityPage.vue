<template>
  <Page :width="group ? 'calc(100% - 64px)' : undefined">
    <template v-if="group" #nav-left>
      <GuildSwitcher :group="group" @select="linkId = $event.LinkId" />
      <span class="mx-1.5 h-5 w-px bg-tint-strong max-md:hidden" />
      <SFTabs v-model="tab" :options="tabOptions" class="max-md:hidden" />
    </template>
    <template v-if="group" #nav-right>
      <SFButton variant="ghost" :aria-label="localize.global('general.copy_image')" :disabled="isCopying ? 'loading' : !table" @click="copy">
        <SFIcon name="copy" />
        <span class="max-md:hidden">{{ localize.global('general.copy_image') }}</span>
      </SFButton>
      <SFButton variant="ghost" :aria-label="localize.global('general.save_image')" :disabled="isSaving ? 'loading' : !table" @click="save">
        <SFIcon name="download" />
        <span class="max-md:hidden">{{ localize.global('general.save_image') }}</span>
      </SFButton>
    </template>

    <div v-if="guild" class="-mt-2 -mb-12 flex flex-col gap-3.5">
      <SFTabs v-model="tab" :options="tabOptions" stretch class="md:hidden" />

      <Timeline v-model="period" :guild="guild" />

      <div v-if="table" :key="tab" class="max-h-[calc(100dvh-260px)] overflow-auto max-md:max-h-[80dvh]" tabindex="0" role="region" :aria-label="localize(`${tab}.title`)">
        <HellevatorTable v-if="tab === 'hellevator'" :table="hellevatorTable!" />
        <BattlesTable v-else :table="battlesTable!" />
      </div>
      <SFParagraph v-else type="muted" class="py-10 text-center">{{ localize(`${tab}.empty`) }}</SFParagraph>
    </div>

    <GuildSelector v-else @select="linkId = $event.LinkId" />
  </Page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFTabs from '@library/SFTabs.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useSuccessToast } from '@utils/toasts'
import { useSubmit } from '@utils/utils'
import { Exporter } from '~/core/exporter'
import GuildSelector from '~/integration/GuildSelector.vue'
import GuildSwitcher from '~/integration/GuildSwitcher.vue'
import { guildSelector } from '~/integration/selector'
import Page from '~/pages/Page.vue'
import BattlesTable from './BattlesTable.vue'
import { createBattlesTable, createHellevatorTable, getToday, readGuild, type Period } from './guild-activity'
import HellevatorTable from './HellevatorTable.vue'
import { drawBattles, drawHellevator } from './image'
import Timeline from './Timeline.vue'

defineOptions({
  name: 'GuildActivityPage'
})

type Tab = 'hellevator' | 'battles'

const localize = useLocalize('guild_activity')

const linkId = ref<string | null>(null)

const group = computed(() => guildSelector.entries.value.find((entry) => entry.LinkId === linkId.value))

const guild = computed(() => group.value && readGuild(group.value))

const period = ref<Period>({ start: 0, end: 0 })

const hellevatorTable = computed(() => guild.value && createHellevatorTable(guild.value, period.value))

const battlesTable = computed(() => guild.value && createBattlesTable(guild.value, period.value))

const tab = ref<Tab>('hellevator')

const tabOptions = computed<SelectOption<Tab>[]>(() => [
  { value: 'hellevator', label: localize('hellevator.title') },
  { value: 'battles', label: localize('battles.title') }
])

const table = computed(() => (tab.value === 'hellevator' ? hellevatorTable.value : battlesTable.value))

watch(guild, () => {
  const today = getToday()

  period.value = { start: today - 6, end: today }
  tab.value = hellevatorTable.value ? 'hellevator' : 'battles'
})

const { submit: save, isSubmitting: isSaving } = useSubmit(async () => {
  Exporter.png(await drawImage(), `guild_activity_${tab.value}_${Exporter.time}`)
})

const { submit: copy, isSubmitting: isCopying } = useSubmit(async () => {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': drawImage() })])

  useSuccessToast(localize.global('general.copy'), localize.global('general.image_copied'))
})

function drawImage() {
  return tab.value === 'hellevator' ? drawHellevator(group.value!, hellevatorTable.value!, localize) : drawBattles(group.value!, battlesTable.value!, localize)
}
</script>
