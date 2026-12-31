import { formatSpacedNumber } from '@utils/formatting'
import { globalLocalize } from '@utils/localization'
import { sortDescending } from '@utils/utils'
import { type PetHabitat, type PlayerModel } from '~/core/models/player'
import { ModelUtils } from '~/core/models/utils'
import { type SimulatorModel } from '~/sim/workers/base'
import { PetModel, type SimulatorPet } from '~/sim/workers/pets'

export type PetPick = Pick<SimulatorPet, 'Type' | 'Pet'>

export type PetValues = {
  pet: number
  level: number
  pack: number
  at100: number
  gladiator: number
}

export type PetChange = {
  habitat: number
  pet: number
  level: number | null
  pack: number | null
  at100: number | null
  gladiator: number | null
}

export type HabitatStatus = {
  owned: boolean
  available: boolean
  waitTime: number | null
}

export const PET_ELEMENTS = [
  { color: '#a596ce', text: 'text-[#a596ce]' },
  { color: '#e9d067', text: 'text-[#e9d067]' },
  { color: '#adc35a', text: 'text-[#adc35a]' },
  { color: '#fda700', text: 'text-[#fda700]' },
  { color: '#60cdef', text: 'text-[#60cdef]' }
]

export function getMonsterId(pet: PetPick) {
  return 800 + 20 * pet.Type + pet.Pet
}

export function getPetImageUrl(pet: PetPick) {
  return `/res/pets/monster${getMonsterId(pet)}.png` as const
}

export function getPetName(pet: PetPick) {
  return globalLocalize(`monsters.${getMonsterId(pet)}`)
}

export function formatPetChance(chance: number) {
  return chance === 0 ? '0%' : `${chance.toFixed(chance < 0.01 ? 5 : 2)}%`
}

export function createHabitat(pet: PetPick): SimulatorPet {
  return {
    Name: getPetName(pet),
    Type: pet.Type,
    Pet: pet.Pet,
    Boss: 1,
    Level: 0,
    Pack: 0,
    At100: 0,
    At150: 0,
    At200: 0,
    Gladiator: 0
  }
}

const HABITATS: PetHabitat[] = ['Shadow', 'Light', 'Earth', 'Fire', 'Water']

export function getHabitatPets(player: PlayerModel, type: number): SimulatorPet[] {
  if (!player.Pets) return []

  const habitat = HABITATS[type]
  const levels = player.Pets[`${habitat}Levels`] as number[]

  const values = {
    Type: type,
    Boss: 0,
    Pack: player.Pets[`${habitat}Count`] as number,
    At100: levels.filter((level) => level >= 100 && level < 150).length,
    At150: levels.filter((level) => level >= 150 && level < 200).length,
    At200: levels.filter((level) => level === 200).length,
    Gladiator: player.Fortress?.Gladiator ?? 0
  }

  return levels.map((level, index) => ({ ...values, Pet: index, Level: level }))
}

export function getUnlockedPetCount(defeatedHabitats: number) {
  return Math.max(3, defeatedHabitats)
}

export function getStrongestPet(pets: SimulatorPet[]) {
  const found = pets.filter((pet) => pet.Level > 0)

  return sortDescending(
    found.map((pet) => ({ pet, power: ModelUtils.estimatePower(PetModel.getModel(pet).Player) })),
    (item) => item.power
  ).at(0)?.pet
}

export function applyPetChanges(base: PetValues, changes: PetChange[], savedLevels: number[]): PetValues {
  const values = { ...base }

  const levels = [...savedLevels]

  for (const change of changes) {
    const previousLevel = levels[change.pet] || 1
    const level = Math.min(100, change.level ?? previousLevel)
    const reached = previousLevel < 100 && level >= 100 ? 1 : 0

    levels[change.pet] = level

    values.pet = change.pet
    values.level = level
    values.pack = Math.min(20, change.pack ?? values.pack)
    values.at100 = Math.min(20, change.at100 ?? values.at100 + reached)
    values.gladiator = Math.min(15, change.gladiator ?? values.gladiator)
  }

  return values
}

// Later fights take over the typed values, so their numbers stay the same
export function removePetChange(changes: PetChange[], habitat: number) {
  const removed = changes.find((change) => change.habitat === habitat)
  const later = changes.filter((change) => change.habitat > habitat)
  const samePet = later.find((change) => change.pet === removed?.pet)

  if (removed && samePet) {
    samePet.level ??= removed.level
  }

  if (removed && later.length > 0) {
    later[0].pack ??= removed.pack
    later[0].at100 ??= removed.at100
    later[0].gladiator ??= removed.gladiator
  }

  return changes.filter((change) => change.habitat !== habitat)
}

export function dropReachedValues(change: PetChange, saved: SimulatorPet | undefined): PetChange {
  if (!saved) return change

  return {
    habitat: change.habitat,
    pet: change.pet,
    level: keepHigher(change.level, saved.Level),
    pack: keepHigher(change.pack, saved.Pack),
    at100: keepHigher(change.at100, saved.At100),
    gladiator: keepHigher(change.gladiator, saved.Gladiator)
  }
}

function keepHigher(value: number | null, saved: number) {
  return value !== null && value > saved ? value : null
}

function formatStatChance(value: number) {
  return value > 0 ? `${(100 * value).toFixed(2)}%` : globalLocalize('general.none')
}

export function formatPetStats(model: SimulatorModel, shown: 'class' | 'basic' | 'all') {
  const isBasicShown = shown !== 'class'
  const data = shown === 'all' ? model.Data : null
  const defense = model.Config.Attribute === 'Strength' ? 'Intelligence' : 'Strength'

  return {
    class: globalLocalize(`general.class${model.Player.Class}`),
    level: isBasicShown ? String(model.Player.Level) : '-',
    health: isBasicShown ? formatSpacedNumber(model.TotalHealth) : '-',
    attribute: isBasicShown ? formatSpacedNumber(model.Player[model.Config.Attribute].Total) : '-',
    defense: isBasicShown ? formatSpacedNumber(model.Player[defense].Total) : '-',
    luck: isBasicShown ? formatSpacedNumber(model.Player.Luck.Total) : '-',
    skip: data ? formatStatChance(data.SkipChance) : '-',
    chance: data ? formatStatChance(data.CriticalChance) : '-',
    damage: data ? formatSpacedNumber(data.Weapon1.Min) : '-',
    critical: data ? `${Math.round(100 * data.CriticalMultiplier)}%` : '-'
  }
}

export type PetStatsText = ReturnType<typeof formatPetStats>
