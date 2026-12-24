<template>
  <div :class="{ 'rounded-lg bg-surface': props.size === 'lg' }">
    <button ref="trigger-ref" type="button" class="flex w-full cursor-pointer items-center text-left text-body outline-none" :class="TRIGGER_CLASSES[props.size]" :aria-label="`${localize('picker.change')}: ${getPetName(pet)}`" aria-haspopup="menu" :aria-expanded="open" @click="toggle">
      <img :src="getPetImageUrl(pet)" alt="" class="shrink-0 object-contain" :class="IMAGE_CLASSES[props.size]" />
      <span class="flex min-w-0 flex-auto flex-col">
        <span class="truncate" :class="NAME_CLASSES[props.size]">{{ getPetName(pet) }}</span>
        <span v-if="props.element === undefined" class="truncate font-bold" :class="PET_ELEMENTS[pet.Type].text">{{ localize.global(`general.pet_type${pet.Type}`) }}</span>
      </span>
      <SFIcon name="chevron-down" class="text-muted" :class="{ 'rotate-180': open }" />
    </button>
    <Teleport to="body">
      <SFDropdownMenu v-if="open && position" :anchor="position" :width="menuWidth" :max-height="480" float="right" position="bottom" :class="{ 'scroll-pt-20': props.element === undefined }" @close="close">
        <div v-if="props.element === undefined" class="sticky -top-1 z-10 -mx-1 -mt-1 flex flex-col gap-1 bg-[#232425] p-1">
          <input v-model="query" type="search" :aria-label="localize('picker.search')" :placeholder="localize('picker.search')" class="w-full rounded border border-line bg-page px-3 py-2 leading-5 text-body outline-none placeholder:text-faint focus:border-accent" @keydown.enter.prevent="selectFirstMatch" />
          <SFTabs v-if="!query" v-model="shownElement" :options="elementOptions" stretch />
        </div>
        <div v-if="shownPets.length > 0" role="menu" class="grid grid-cols-5 gap-1">
          <button
            v-for="entry in shownPets"
            :key="`${entry.Type}-${entry.Pet}`"
            type="button"
            role="menuitem"
            :data-selected="isPicked(entry) || undefined"
            :disabled="props.unlocked !== undefined && entry.Pet >= props.unlocked"
            class="flex min-w-0 flex-col items-center justify-center rounded-md px-0.5 py-1.5 text-xs outline-none enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            :class="isPicked(entry) ? 'bg-tint-strong ring-1 ring-accent ring-inset' : 'bg-surface enabled:hover:bg-surface-hover focus-visible:bg-surface-hover'"
            @click="select(entry)"
          >
            <img :src="getPetImageUrl(entry)" alt="" class="size-13 object-contain" :class="{ 'opacity-40 grayscale': props.levels && !props.levels[entry.Pet] }" />
            <span class="w-full truncate text-center font-bold">{{ entry.name }}</span>
            <span v-if="props.levels" class="w-full truncate text-center text-muted">{{ props.levels[entry.Pet] ? `${localize.global('general.level')} ${props.levels[entry.Pet]}` : localize('picker.not_found') }}</span>
          </button>
        </div>
        <SFParagraph v-else type="muted" class="px-3 py-2">{{ localize('picker.empty') }}</SFParagraph>
      </SFDropdownMenu>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import SFIcon from '@library/SFIcon.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFTabs from '@library/SFTabs.vue'
import { useDropdown } from '@utils/interactions'
import { useLocalize } from '@utils/localization'
import { sequence } from '@utils/utils'
import { getPetImageUrl, getPetName, PET_ELEMENTS, type PetPick } from '../pets'

defineOptions({
  name: 'PetSelector'
})

const props = defineProps<{
  /**
   * Offers only the pets of this element, without the element tabs and the search
   */
  element?: number
  /**
   * Level of every pet of the element shown under its name, 0 shows the pet as not found
   */
  levels?: number[]
  unlocked?: number
  /**
   * `sm` looks like an input and `lg` like a separate card
   */
  size: 'sm' | 'lg'
}>()

const pet = defineModel<PetPick>({ required: true })

const TRIGGER_CLASSES = {
  sm: 'h-9.5 gap-2 rounded-md border border-line bg-surface px-3 focus-visible:border-accent',
  lg: 'gap-3 rounded-lg px-4 py-2.5 transition hover:bg-surface-hover focus-visible:bg-surface-hover'
}

const IMAGE_CLASSES = {
  sm: 'size-7.5',
  lg: 'size-12'
}

const NAME_CLASSES = {
  sm: '',
  lg: 'text-lg leading-6 font-bold text-white'
}

const localize = useLocalize('pets')

const shownElement = ref(pet.value.Type)
const query = ref('')
const menuWidth = ref(464)

const triggerElement = useTemplateRef('trigger-ref')

const { open, position, toggle: toggleOpen, close } = useDropdown(triggerElement, triggerElement)

const elementOptions = computed(() => sequence(5).map((type) => ({ value: type, label: localize.global(`general.pet_type${type}`) })))

const shownPets = computed(() => {
  const search = query.value.trim().toLowerCase()
  const types = search ? sequence(5) : [props.element ?? shownElement.value]
  const pets = types.flatMap((type) => sequence(20).map((index) => ({ Type: type, Pet: index })))

  return pets.map((entry) => ({ ...entry, name: getPetName(entry) })).filter((entry) => !search || entry.name.toLowerCase().includes(search))
})

function isPicked(entry: PetPick) {
  return entry.Type === pet.value.Type && entry.Pet === pet.value.Pet
}

function toggle() {
  shownElement.value = pet.value.Type
  query.value = ''
  menuWidth.value = Math.min(464, window.innerWidth - 32)

  toggleOpen()
}

function select(entry: PetPick) {
  pet.value = {
    Type: entry.Type,
    Pet: entry.Pet
  }

  close()
}

function selectFirstMatch() {
  const first = shownPets.value.at(0)

  if (first) {
    select(first)
  }
}
</script>
