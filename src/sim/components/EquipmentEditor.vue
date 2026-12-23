<template>
  <div class="flex flex-col gap-3.5">
    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between gap-2">
        <SFHeading level="6">{{ localize('equipment') }}</SFHeading>
        <div class="-my-1.5 flex items-center gap-1">
          <SFButton v-if="mannequinSlots.length" variant="ghost" size="sm" @click="swapMannequin">
            <SFIcon name="arrow-right-arrow-left" />
            {{ localize('swap_mannequin') }}
          </SFButton>
          <SFDropdown :items="equipmentItems" :label="localize('more')" size="sm" float="left">
            <SFIcon name="ellipsis-vertical" />
          </SFDropdown>
        </div>
      </div>
      <div v-for="slot in slots" :key="slot" class="rounded-md border border-line bg-page">
        <div class="flex items-center">
          <button
            type="button"
            class="flex min-w-0 flex-auto cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left leading-5 outline-none hover:bg-surface-hover focus-visible:bg-surface-hover"
            :aria-label="localize(`slot.${slot}`)"
            :aria-expanded="openSlot === slot"
            aria-haspopup="menu"
            @click="toggleSlot(slot, $event)"
          >
            <img v-if="hasItem(slot)" :src="`/${getItem(slot).ImageUrl}`" alt="" class="size-11 shrink-0 object-contain" />
            <span class="flex min-w-0 flex-auto flex-col">
              <span class="flex min-w-0 gap-2">
                <span class="shrink-0 font-bold">{{ localize(`slot.${slot}`) }}</span>
                <span class="flex-auto truncate">{{ hasItem(slot) ? getItem(slot).Name : localize('empty') }}</span>
                <span v-if="hasItem(slot) && getItem(slot).ItemLevel" class="shrink-0 text-xs leading-5 text-muted"
                  ><span :class="{ 'text-danger': isDated(getItem(slot)) }">{{ getItem(slot).ItemLevel }}</span
                  >{{ maximumItemLevelText }}</span
                >
              </span>
              <EquipmentItemBadges v-if="hasItem(slot)" :item="getItem(slot)" stats class="mt-1 min-h-11" />
            </span>
          </button>
          <SFTooltip v-if="props.swaps[slot]" :content="localize('reset_to', { item: getOriginalName(slot) })">
            <SFButton variant="ghost" icon size="sm" :aria-label="localize('reset_to', { item: getOriginalName(slot) })" @click="resetSlot(slot)">
              <SFIcon name="rotate-left" />
            </SFButton>
          </SFTooltip>
          <SFButton v-if="hasItem(slot)" variant="ghost" icon size="sm" class="mr-1" :aria-label="localize('details')" :aria-expanded="expandedSlot === slot" @click="toggleDetails(slot)">
            <SFIcon name="chevron-down" :class="{ 'rotate-180': expandedSlot === slot }" />
          </SFButton>
        </div>

        <div v-if="expandedSlot === slot && hasItem(slot)" class="grid grid-cols-2 gap-2 border-t border-line p-2">
          <SFSelect :model-value="props.swaps[slot]?.extras ?? ''" :label="localize('extras_from')" :description="localize('extras_from_description')" :options="extrasOptions" class="col-span-2" @update:model-value="(value) => changeEdit(slot, { extras: value || undefined })">
            <template #value="{ option }">
              <span class="flex min-w-0 items-center gap-2">
                <img :src="option.image" alt="" class="size-5 shrink-0 object-contain" />
                <span class="truncate">{{ option.label }}</span>
              </span>
            </template>
            <template #option="{ option }">
              <img :src="option.image" alt="" class="mr-1 size-11 shrink-0 object-contain" />
              <span class="flex min-w-0 flex-1 flex-col gap-1">
                <span>{{ option.label }}</span>
                <EquipmentItemBadges :item="getExtrasItem(option.value)" :empty="localize('no_extras')" />
              </span>
            </template>
          </SFSelect>
          <SFSelect v-if="canHaveRune(slot)" :model-value="String(getRune(slot).type)" :label="localize('rune')" :options="getRuneOptions(slot)" @update:model-value="(value) => changeRune(slot, Number(value), getRune(slot).value)" />
          <SFNumber v-if="canHaveRune(slot)" :model-value="getRune(slot).value" :label="localize('rune_value')" :min="0" :max="getRuneLimit(getRune(slot).type)" :step="1" :readonly="getRune(slot).type === 0" centered @update:model-value="(value) => changeRune(slot, getRune(slot).type, value ?? 0)" />
          <SFSelect :model-value="String(getGem(slot).type)" :label="localize('gem')" :options="gemOptions" @update:model-value="(value) => changeGem(slot, Number(value), getGem(slot).value)" />
          <SFNumber :model-value="getGem(slot).value" :label="localize('gem_value')" :min="0" :step="1" :readonly="getGem(slot).type === 0" centered @update:model-value="(value) => changeGem(slot, getGem(slot).type, value ?? 0)" />
          <SFSelect :model-value="String(getEnchantment(slot))" :label="localize('enchantment')" :options="yesNoOptions" @update:model-value="(value) => changeEdit(slot, { enchantment: value === 'true' })" />
          <SFNumber :model-value="getItem(slot).Upgrades" :label="localize.global('general.upgrades')" :min="0" :max="MAXIMUM_UPGRADES" :step="1" centered @update:model-value="(value) => changeEdit(slot, { upgrades: Math.min(value ?? 0, MAXIMUM_UPGRADES) })" />
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-2 border-t border-line pt-3.5">
      <SFHeading level="6">{{ localize('potions') }}</SFHeading>
      <SFSelect v-for="(potion, index) in props.character.potions" :key="index" :model-value="getPotionValue(potion)" :options="getPotionOptions(index)" @update:model-value="(value) => changePotion(index, value)" />
    </div>

    <div class="flex flex-col gap-2 border-t border-line pt-3.5">
      <SFHeading level="6">{{ localize('pets') }}</SFHeading>
      <div class="grid grid-cols-5 gap-2">
        <SFNumber v-for="(habitat, index) in PET_HABITATS" :key="habitat" :model-value="props.character.pets[habitat]" :label="localize.global(`general.pet_type${index}`)" :min="0" :max="100" :step="1" centered @update:model-value="(value) => changePet(habitat, value ?? 0)" />
      </div>
    </div>

    <Teleport to="body">
      <SFDropdownMenu v-if="openSlot && position" :anchor="position" :width="position.right - position.left" float="right" position="bottom" @close="closeSlot">
        <ul role="menu" class="flex flex-col">
          <li role="none">
            <button type="button" role="menuitem" class="flex w-full cursor-pointer items-center gap-4 rounded px-3 py-2 text-left outline-none" :class="menuSwap ? 'hover:bg-surface-hover focus-visible:bg-surface-hover' : 'bg-accent-tint'" @click="selectItem('')">
              <img v-if="menuCurrent.Type > 0" :src="`/${menuCurrent.ImageUrl}`" alt="" class="size-11 shrink-0 object-contain" />
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="flex min-w-0 gap-2">
                  <span class="min-w-0 flex-auto">{{ menuCurrent.Type > 0 ? menuCurrent.Name : localize('empty') }}</span>
                  <span v-if="menuCurrent.Type > 0 && menuCurrent.ItemLevel" class="shrink-0 text-xs leading-5 text-muted"
                    ><span :class="{ 'text-danger': isDated(menuCurrent) }">{{ menuCurrent.ItemLevel }}</span
                    >{{ maximumItemLevelText }}</span
                  >
                </span>
                <EquipmentItemBadges v-if="menuCurrent.Type > 0" :item="menuCurrent" stats class="mt-1 min-h-11" />
              </span>
            </button>
          </li>
          <template v-for="entry in menuEntries" :key="entry.id">
            <li v-if="entry.header" role="presentation" class="px-3 pt-2 pb-1 text-xs font-bold text-muted uppercase">
              {{ localize(`pool.${entry.pool}`) }}
            </li>
            <li role="none">
              <button type="button" role="menuitem" class="flex w-full cursor-pointer items-center gap-4 rounded px-3 py-2 text-left outline-none" :class="menuSwap === entry.id ? 'bg-accent-tint' : 'hover:bg-surface-hover focus-visible:bg-surface-hover'" @click="selectItem(entry.id)">
                <img :src="`/${entry.item.ImageUrl}`" alt="" class="size-11 shrink-0 object-contain" />
                <span class="flex min-w-0 flex-1 flex-col">
                  <span class="flex min-w-0 gap-2">
                    <span class="min-w-0 flex-auto">{{ entry.item.Name }}</span>
                    <span v-if="entry.item.ItemLevel" class="shrink-0 text-xs leading-5 text-muted"
                      ><span :class="{ 'text-danger': isDated(entry.item) }">{{ entry.item.ItemLevel }}</span
                      >{{ maximumItemLevelText }}</span
                    >
                  </span>
                  <EquipmentItemBadges :item="getMenuItem(entry)" stats class="mt-1 min-h-11" />
                </span>
              </button>
            </li>
          </template>
        </ul>
      </SFDropdownMenu>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDropdown from '@library/SFDropdown.vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFNumber from '@library/SFNumber.vue'
import SFSelect from '@library/SFSelect.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { type DropdownItem, type SelectOption } from '@utils/components'
import { useInert } from '@utils/interactions'
import { useLocalize } from '@utils/localization'
import { useAnimationFramePosition } from '@utils/position'
import { ItemModel } from '~/core/models/item'
import { type AnyEquipmentSlot, type PetHabitat, type PlayerModel } from '~/core/models/player'
import { type ItemVariant } from '~/playa/items'
import {
  buildEditedItem,
  EQUIPMENT_SLOTS,
  EQUIPPED_EXTRAS,
  GEM_TYPES,
  isItemDated,
  LIFE_POTION_SIZE,
  LIFE_POTION_TYPE,
  listEquipmentCandidates,
  listEquipmentCharacters,
  type EquipmentCandidate,
  MAXIMUM_UPGRADES,
  PET_HABITATS,
  POTION_SIZES,
  POTION_TYPES,
  RUNE_LIMITS,
  type CharacterPotion,
  type CharacterState,
  type EquipmentPool,
  type EquipmentSwaps,
  type ItemEdit
} from '~/sim/equipment'
import EquipmentItemBadges from './EquipmentItemBadges.vue'

defineOptions({
  name: 'EquipmentEditor'
})

type ExtrasSource = {
  id: string
  pool: EquipmentPool | 'own' | 'equipped'
  item: ItemModel
}

const props = defineProps<{
  /**
   * Imported character holding the items that can be swapped in
   */
  source: PlayerModel
  /**
   * 0 for the player, 1 to 3 for the companions
   */
  index: number
  /**
   * Item picked for each slot, together with its rune, gem and enchantment
   */
  swaps: EquipmentSwaps
  /**
   * Pets and potions, which the items do not decide
   */
  character: CharacterState
}>()

const emit = defineEmits<{
  /**
   * An item, a potion or a pet was changed
   */
  change: [swaps: EquipmentSwaps, character: CharacterState]
}>()

const EMPTY_ITEM = ItemModel.empty()

const localize = useLocalize('editor.equipment')

const openSlot = ref<AnyEquipmentSlot | null>(null)
const expandedSlot = ref<AnyEquipmentSlot | null>(null)

let openElement: HTMLElement | null = null

const isSlotOpen = computed(() => openSlot.value !== null)

const position = useAnimationFramePosition(isSlotOpen, () => openElement?.getBoundingClientRect())

useInert(isSlotOpen)

const character = computed(() => listEquipmentCharacters(props.source)[props.index] ?? props.source)

const slots = computed(() => EQUIPMENT_SLOTS.filter((slot) => character.value.Items[slot]))

const candidates = computed(() => Object.fromEntries(slots.value.map((slot) => [slot, listEquipmentCandidates(props.source, slot, character.value)])) as Record<AnyEquipmentSlot, ReturnType<typeof listEquipmentCandidates>>)

const mannequinSlots = computed(() => (props.index === 0 ? slots.value.filter((slot) => candidates.value[slot].some((candidate) => candidate.id === `dummy:${slot}`)) : []))

const equipmentItems = computed(() => {
  const items: DropdownItem[] = [{ label: localize('reset_all'), disabled: Object.keys(props.swaps).length === 0, action: () => change({}) }]

  if (props.source.MaximumItemLevel) {
    items.push({ label: localize('best_all.Epic'), action: () => swapBest('Epic') }, { label: localize('best_all.EpicAll'), action: () => swapBest('EpicAll') })
  }

  return items
})

const menuSwap = computed(() => (openSlot.value ? props.swaps[openSlot.value]?.id : undefined))

const menuCurrent = computed(() => (openSlot.value ? (character.value.Items[openSlot.value] ?? EMPTY_ITEM) : EMPTY_ITEM))

const menuEntries = computed(() => {
  const list = openSlot.value ? candidates.value[openSlot.value] : []

  return list.map((candidate, index) => ({ ...candidate, header: candidate.pool !== list[index - 1]?.pool }))
})

const extrasSources = computed<ExtrasSource[]>(() => {
  const slot = expandedSlot.value

  if (!slot) return []

  const original = character.value.Items[slot] ?? EMPTY_ITEM
  const swap = props.swaps[slot]?.id
  const list = candidates.value[slot] ?? []
  const own = swap ? (list.find((candidate) => candidate.id === swap)?.item ?? original) : original

  const sources: ExtrasSource[] = [{ id: '', pool: 'own', item: own }]

  if (swap && original.Type > 0) {
    sources.push({ id: EQUIPPED_EXTRAS, pool: 'equipped', item: original })
  }

  return [...sources, ...list.filter((candidate) => candidate.id !== swap && candidate.pool !== 'best')]
})

const extrasOptions = computed(() => {
  const options: SelectOption[] = []

  extrasSources.value.forEach((source, index) => {
    if (source.pool !== 'own' && source.pool !== extrasSources.value[index - 1]?.pool) {
      options.push({ type: 'header', label: localize(`pool.${source.pool}`) })
    }

    options.push({ value: source.id, label: source.pool === 'own' ? localize('own_extras') : source.item.Name, image: `/${source.item.ImageUrl}` as const })
  })

  return options
})

const extrasItems = computed(() => new Map(extrasSources.value.map((source) => [source.id, source.item])))

const runeOptions = computed(() => Object.keys(RUNE_LIMITS).map((type) => ({ value: type, label: localize.global(`general.rune${Number(type) - 30}`) })))

const WEAPON_RUNES = ['40', '41', '42']

const gemOptions = computed<SelectOption[]>(() => [{ value: '0', label: localize.global('general.none') }, ...GEM_TYPES.map((type) => ({ value: String(type), label: localize.global(`general.gem${type}`), image: `/res/gem${type}.png` as const }))])

const yesNoOptions = computed<SelectOption[]>(() => [
  { value: 'false', label: localize.global('general.no') },
  { value: 'true', label: localize.global('general.yes') }
])

const usedPotionTypes = computed(() => props.character.potions.map((potion) => potion.type))

function getPotionValue(potion: CharacterPotion) {
  return potion.type > 0 ? `${potion.type}:${potion.size}` : '0'
}

function getPotionOptions(index: number): SelectOption[] {
  const options: SelectOption[] = [{ value: '0', label: localize.global('general.none') }]

  for (const type of POTION_TYPES) {
    if (type !== props.character.potions[index].type && usedPotionTypes.value.includes(type)) continue

    options.push({ type: 'divider' })

    // The life potion only comes at full strength
    for (const size of type === LIFE_POTION_TYPE ? [LIFE_POTION_SIZE] : POTION_SIZES) {
      options.push({ value: `${type}:${size}`, label: `${localize.global(`general.potion${type}`)} ${size}%`, image: getPotionImageUrl(type, size) })
    }
  }

  return options
}

function getPotionImageUrl(type: number, size: number) {
  return `/res/potions/potion_${type}_${size}.png` as const
}

function getItem(slot: AnyEquipmentSlot) {
  const current = character.value.Items[slot] ?? EMPTY_ITEM
  const edit = props.swaps[slot]

  return (edit ? buildEditedItem(props.source, props.source.Class, props.index, current, edit) : undefined) ?? current
}

function getMenuItem(entry: EquipmentCandidate) {
  // Picking a best in slot item copies the extras of the equipped one, so the entry shows them already
  if (entry.pool === 'best' && menuCurrent.value.Type > 0) {
    return buildEditedItem(props.source, props.source.Class, props.index, menuCurrent.value, { id: entry.id, extras: EQUIPPED_EXTRAS }) ?? entry.item
  }

  return entry.item
}

function hasItem(slot: AnyEquipmentSlot) {
  return getItem(slot).Type > 0
}

const maximumItemLevelText = computed(() => (props.source.MaximumItemLevel ? ` / ${props.source.MaximumItemLevel}` : ''))

function isDated(item: ItemModel) {
  return !!props.source.MaximumItemLevel && isItemDated(item, props.source.MaximumItemLevel)
}

function getRune(slot: AnyEquipmentSlot) {
  const item = getItem(slot)

  return props.swaps[slot]?.rune ?? { type: item.HasRune ? item.AttributeTypes[2] : 0, value: item.RuneValue }
}

function getGem(slot: AnyEquipmentSlot) {
  const item = getItem(slot)

  return props.swaps[slot]?.gem ?? { type: item.GemType, value: item.GemValue }
}

function getEnchantment(slot: AnyEquipmentSlot) {
  return props.swaps[slot]?.enchantment ?? getItem(slot).HasEnchantment
}

function canHaveRune(slot: AnyEquipmentSlot) {
  return getItem(slot).Type !== 2
}

function getRuneOptions(slot: AnyEquipmentSlot): SelectOption[] {
  const weapon = getItem(slot).Type === 1

  return [{ value: '0', label: localize.global('general.none') }, ...runeOptions.value.filter((option) => WEAPON_RUNES.includes(option.value) === weapon)]
}

function getRuneLimit(type: number) {
  return RUNE_LIMITS[type] ?? 0
}

function getExtrasItem(id: string) {
  return extrasItems.value.get(id) ?? EMPTY_ITEM
}

function getOriginalName(slot: AnyEquipmentSlot) {
  const item = character.value.Items[slot]

  return item && item.Type > 0 ? item.Name : localize('empty')
}

function toggleSlot(slot: AnyEquipmentSlot, event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) {
    // The row around the button, so the menu takes the width of the whole row
    openElement = event.currentTarget.parentElement
  }

  openSlot.value = openSlot.value === slot ? null : slot
}

function toggleDetails(slot: AnyEquipmentSlot) {
  expandedSlot.value = expandedSlot.value === slot ? null : slot
}

function closeSlot() {
  openSlot.value = null
}

function change(swaps: EquipmentSwaps) {
  emit('change', swaps, props.character)
}

function changeEdit(slot: AnyEquipmentSlot, edit: Partial<ItemEdit>) {
  change({ ...props.swaps, [slot]: { ...props.swaps[slot], ...edit } })
}

function changeRune(slot: AnyEquipmentSlot, type: number, value: number) {
  changeEdit(slot, { rune: { type, value: Math.min(value, getRuneLimit(type)) } })
}

function changeGem(slot: AnyEquipmentSlot, type: number, value: number) {
  changeEdit(slot, { gem: { type, value } })
}

function resetSlot(slot: AnyEquipmentSlot) {
  const next = { ...props.swaps }

  delete next[slot]

  change(next)
}

function swapBest(variant: ItemVariant) {
  const next = { ...props.swaps }

  for (const slot of slots.value) {
    const candidate = candidates.value[slot].find((entry) => entry.id.startsWith(`best:${variant}:`))

    if (candidate) {
      const original = character.value.Items[slot]

      next[slot] = { id: candidate.id, extras: original && original.Type > 0 ? EQUIPPED_EXTRAS : undefined }
    }
  }

  change(next)
}

function swapMannequin() {
  const wearsMannequin = mannequinSlots.value.every((slot) => props.swaps[slot]?.id === `dummy:${slot}`)
  const next = { ...props.swaps }

  for (const slot of mannequinSlots.value) {
    if (wearsMannequin) {
      delete next[slot]
    } else {
      next[slot] = { id: `dummy:${slot}` }
    }
  }

  change(next)
}

function selectItem(id: string) {
  const slot = openSlot.value

  if (!slot) return

  closeSlot()

  const next = { ...props.swaps }

  if (id) {
    const candidate = candidates.value[slot].find((entry) => entry.id === id)
    const original = character.value.Items[slot]

    next[slot] = { id, extras: candidate?.pool === 'best' && original && original.Type > 0 ? EQUIPPED_EXTRAS : undefined }
  } else {
    delete next[slot]
  }

  change(next)
}

function changePotion(index: number, value: string) {
  const [type, size] = value.split(':').map(Number)
  const potion = { type, size: size || LIFE_POTION_SIZE }
  const potions = props.character.potions.map((entry, position) => (position === index ? potion : entry))

  emit('change', props.swaps, { ...props.character, potions })
}

function changePet(habitat: PetHabitat, value: number) {
  emit('change', props.swaps, { ...props.character, pets: { ...props.character.pets, [habitat]: value } })
}
</script>
