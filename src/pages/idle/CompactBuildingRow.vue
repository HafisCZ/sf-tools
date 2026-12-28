<template>
  <div class="border-t border-line" :class="{ 'bg-white/6': props.open }">
    <div class="flex min-h-16 items-center gap-2.5 px-3 py-2">
      <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" :aria-expanded="props.open" @click="emit('toggle')">
        <BuildingPicture :image="props.image" :upgrade="Number(upgrade)" />
        <span class="flex min-w-0 flex-col gap-0.5">
          <span class="leading-tight font-bold" :class="{ 'text-accent': props.suggested }">{{ props.name }}</span>
          <span class="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted">
            {{ localize.global('general.level_value', { level: level ?? 0 }) }}
            <SFIcon name="chevron-down" class="text-[9px]" :class="{ 'rotate-180': props.open }" />
          </span>
        </span>
      </button>
      <div class="flex w-19.5 shrink-0 flex-col items-end whitespace-nowrap" :class="{ 'text-accent': props.preview }">
        <span>{{ props.cost }}</span>
        <span class="text-xs">{{ props.estimation }}</span>
      </div>
      <SFButton class="h-11 w-19 shrink-0 px-0! text-sm!" :disabled="props.levelNext === level" @click="emit('apply')">{{ props.levelNext }}</SFButton>
    </div>
    <div v-if="props.open" class="grid grid-cols-[minmax(max-content,1fr)_auto_--spacing(19)] gap-x-2.5 gap-y-3 pt-0.5 pr-3 pb-3.5 pl-16.5 [&_label]:text-xs [&_label]:font-normal [&_label]:text-muted">
      <SFSelect v-model="upgrade" :options="props.upgradeOptions" :label="localize.global('general.upgrades')" class="col-span-2 [&_button]:py-[11px]" />
      <SFNumber v-model="level" :label="localize.global('general.level')" :required="props.levelMin > 0" :min="props.levelMin" :max="MAX_LEVEL" :step="1" validation-position="floating" class="py-[11px]!" />
      <div class="flex min-w-0 flex-col gap-0.5">
        <span class="text-xs text-muted">{{ localize('table.cycle_duration') }}</span>
        <span class="whitespace-nowrap" :class="{ 'text-accent': props.preview }">{{ props.cycleDuration }}</span>
      </div>
      <div class="flex min-w-0 flex-col gap-0.5">
        <span class="text-xs text-muted">{{ localize('table.cycle_money') }}</span>
        <span class="whitespace-nowrap" :class="{ 'text-accent': props.preview }">{{ props.cycleMoney }}</span>
      </div>
      <div class="flex min-w-0 flex-col gap-0.5">
        <span class="text-xs text-muted">{{ localize('table.money_share') }}</span>
        <span class="whitespace-nowrap" :class="{ 'text-accent': props.preview }">{{ props.moneyShare }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import BuildingPicture from '~/pages/idle/BuildingPicture.vue'
import { MAX_LEVEL } from '~/playa/idle'

defineOptions({
  name: 'CompactBuildingRow'
})

const props = defineProps<{
  /**
   * Name of the building
   */
  name: string
  /**
   * Address of the building picture
   */
  image: string
  /**
   * Shows the fields and the remaining values
   */
  open: boolean
  /**
   * Marks the building as the best one to upgrade next
   */
  suggested: boolean
  /**
   * Marks the values as those after the upgrade
   */
  preview: boolean
  /**
   * Options of the upgrade field
   */
  upgradeOptions: SelectOption[]
  /**
   * Lowest allowed level
   */
  levelMin: number
  /**
   * Level shown on the button
   */
  levelNext: number
  /**
   * Price of the upgrade
   */
  cost: string
  /**
   * Time until the upgrade can be bought
   */
  estimation: string
  /**
   * Length of one cycle
   */
  cycleDuration: string
  /**
   * Money made in one cycle
   */
  cycleMoney: string
  /**
   * Share of the total income
   */
  moneyShare: string
}>()

const level = defineModel<number | null>('level', { required: true })

const upgrade = defineModel<string>('upgrade', { required: true })

const emit = defineEmits<{
  /**
   * Building was tapped
   */
  toggle: []
  /**
   * Button with the next level was pressed
   */
  apply: []
}>()

const localize = useLocalize('idle')
</script>
