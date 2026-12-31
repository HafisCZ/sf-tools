import { globalLocalize } from '@utils/localization'
import { ItemModel } from '~/core/models/item'
import { CompanionModel, PlayerModel, type AnyEquipmentSlot, type PetHabitat, type PlayerInventory } from '~/core/models/player'
import { ModelUtils } from '~/core/models/utils'
import { Calculations } from '~/playa/calculations'
import { CLASS_ITEMS, ItemGenerator, Loca, type ItemVariant } from '~/playa/items'
import { ASSASSIN } from './workers/base'

export type EquipmentPool = 'backpack' | 'shop' | 'dummy' | 'best'

export type EquipmentCandidate = {
  id: string
  pool: EquipmentPool
  item: ItemModel
}

export type ItemEdit = {
  id?: string
  extras?: string
  upgrades?: number
  rune?: { type: number; value: number }
  gem?: { type: number; value: number }
  enchantment?: boolean
}

export type EquipmentSwaps = Partial<Record<AnyEquipmentSlot, ItemEdit>>

export type CharacterPotion = {
  type: number
  size: number
}

export type CharacterState = {
  pets: Record<PetHabitat, number>
  potions: CharacterPotion[]
}

export const EQUIPMENT_SLOTS: AnyEquipmentSlot[] = ['Head', 'Body', 'Hand', 'Feet', 'Neck', 'Belt', 'Ring', 'Misc', 'Wpn1', 'Wpn2']

export const PET_HABITATS: PetHabitat[] = ['Shadow', 'Light', 'Earth', 'Fire', 'Water']

export const POTION_SLOTS = 3

export const POTION_SIZES = [10, 15, 25]

export const POTION_TYPES = [1, 2, 3, 4, 5, 6]

export const LIFE_POTION_TYPE = 6

export const LIFE_POTION_SIZE = 25

export const MAXIMUM_UPGRADES = 20

// Everything evaluateCommon caps a rune at
export const RUNE_LIMITS: Record<number, number> = {
  31: 50,
  32: 50,
  33: 5,
  34: 10,
  35: 15,
  36: 75,
  37: 75,
  38: 75,
  39: 75,
  40: 60,
  41: 60,
  42: 60
}

export const GEM_TYPES = [1, 2, 3, 4, 5, 6, 7]

export const EQUIPPED_EXTRAS = 'equipped'

export function createCharacterState(character: PlayerModel): CharacterState {
  const potions = (character.Potions ?? []).filter((potion) => potion.Type > 0).map((potion) => ({ type: potion.Type, size: potion.Size }))

  return {
    pets: Object.fromEntries(PET_HABITATS.map((habitat) => [habitat, character.Pets?.[habitat] ?? 0])) as Record<PetHabitat, number>,
    potions: Array.from({ length: POTION_SLOTS }, (_, index) => potions[index] ?? { type: 0, size: 25 })
  }
}

const LIST_POOLS: Record<'backpack' | 'shop', (inventory: PlayerInventory) => ItemModel[]> = {
  backpack: (inventory) => [...inventory.Backpack, ...inventory.Chest],
  shop: (inventory) => inventory.Shop
}

export function listEquipmentCandidates(source: PlayerModel, slot: AnyEquipmentSlot, character: PlayerModel) {
  const { type, itemClass } = getSlotTarget(character, slot)
  const candidates: EquipmentCandidate[] = []

  if (!source.Inventory || itemClass === undefined) return candidates

  const fits = (item: ItemModel) => item.Type === type && item.Class === itemClass

  for (const [pool, getItems] of Object.entries(LIST_POOLS) as [EquipmentPool, (inventory: PlayerInventory) => ItemModel[]][]) {
    getItems(source.Inventory).forEach((item, index) => {
      if (fits(item)) {
        candidates.push({ id: `${pool}:${index}`, pool, item })
      }
    })
  }

  for (const [key, item] of Object.entries(source.Inventory.Dummy) as [AnyEquipmentSlot, ItemModel][]) {
    if (fits(item)) {
      candidates.push({ id: `dummy:${key}`, pool: 'dummy', item })
    }
  }

  if (source.MaximumItemLevel) {
    for (const variant of ['Epic', 'EpicAll'] as const) {
      candidates.push({
        id: `best:${variant}:${type}:${itemClass}:${character.Class}`,
        pool: 'best',
        item: buildBestItem(source.MaximumItemLevel, variant, type, itemClass, character.Class)
      })
    }
  }

  return candidates
}

// Top rolls of an epic at the given item level, armor and damage follow the gear class and the attributes the wearer
function buildBestItem(quality: number, variant: ItemVariant, type: number, itemClass: number, characterClass: number) {
  const attribute = ItemGenerator.attributes(quality, variant, type === 1 && ItemGenerator.isTwoHanded(characterClass))[0].Max
  const attributeType = ItemGenerator.attributeTypes(variant, characterClass)[0]

  let first = 0
  let second = 0

  if (type === 1) {
    const damage = ItemGenerator.damage(quality, itemClass)

    first = damage.DamageMin.Min
    second = damage.DamageMax.Max
  } else if (type === 2) {
    first = ItemGenerator.blockChance(quality)
  } else if (type < 8) {
    first = ItemGenerator.armor(quality, itemClass).Max
  }

  const item = new ItemModel(ItemModel.MODERN, [type, 0, 0, (itemClass - 1) * 1000 + 50, 0, first, second, attributeType, 0, 0, attribute, 0, 0, 0, 0, 0, 0, quality, 0], 0, 0)

  item._NameSet = true
  item._Name = globalLocalize(`editor.equipment.best.${variant}`)
  item._ImageUrlSet = true
  item._ImageUrl = Loca.slot(type)

  return item
}

const SLOT_TYPES: Record<AnyEquipmentSlot, number> = {
  Head: 6,
  Body: 3,
  Hand: 5,
  Feet: 4,
  Neck: 8,
  Belt: 7,
  Ring: 9,
  Misc: 10,
  Wpn1: 1,
  Wpn2: 2
}

function getSlotTarget(character: PlayerModel, slot: AnyEquipmentSlot) {
  const type = slot === 'Wpn2' && character.Class === ASSASSIN ? SLOT_TYPES.Wpn1 : SLOT_TYPES[slot]

  // Amulets, rings and talismans are the same for every class
  if (type >= 8) {
    return { type, itemClass: 1 }
  }

  const items = CLASS_ITEMS[character.Class]

  // Classes without a shield have nothing to put in the second hand
  if (type === 2) {
    return { type, itemClass: items.shield ? 1 : undefined }
  }

  return { type, itemClass: type === 1 ? items.weapon : items.armor }
}

export function listEquipmentCharacters(player: PlayerModel) {
  const companions = player.Companions

  return companions ? [player, ...PlayerModel.COMPANIONS.map((key) => companions[key])] : [player]
}

export function applyEquipmentSwaps(source: PlayerModel, swaps: EquipmentSwaps[], character?: CharacterState, modify?: (player: PlayerModel, characters: PlayerModel[]) => void) {
  const player = new PlayerModel(source.Data)
  const characters = listEquipmentCharacters(player)

  const imported = characters.map(readAttributeTotals)

  evaluateCharacters(player, characters)

  const evaluated = characters.map(readAttributeTotals)

  if (character) {
    applyCharacterState(player, characters, character)
  }

  characters.forEach((model, index) => {
    for (const [slot, edit] of Object.entries(swaps[index] ?? {}) as [AnyEquipmentSlot, ItemEdit][]) {
      const current = model.Items[slot]

      if (!current) continue

      const replacement = buildEditedItem(source, player.Class, index, current, edit)

      if (!replacement) continue

      model.Armor += getArmorValue(replacement) - getArmorValue(current)
      model.Items[slot] = replacement
    }
  })

  modify?.(player, characters)

  evaluateCharacters(player, characters)

  characters.forEach((model, index) => {
    PlayerModel.ATTRIBUTES.forEach((attribute, position) => {
      model[attribute].Total = imported[index][position] + (model[attribute].Total - evaluated[index][position])
    })
  })

  return player
}

function applyCharacterState(player: PlayerModel, characters: PlayerModel[], state: CharacterState) {
  const potions = state.potions.filter((potion) => potion.type > 0)

  for (const model of characters) {
    model.Pets = { ...model.Pets, ...state.pets }

    model.Potions = Object.assign(
      potions.map((potion) => ({ Type: potion.type, Size: potion.size })),
      { Life: potions.find((potion) => potion.type === LIFE_POTION_TYPE)?.size ?? 0 }
    )
  }

  // Companions share the player's pets and potions, so the models above must not drift apart
  player.Pets = { ...player.Pets, ...state.pets }
}

function editItem(item: ItemModel, edit: ItemEdit) {
  if (edit.upgrades !== undefined) {
    item.upgradeTo(edit.upgrades)
  }

  if (edit.rune && (edit.rune.type > 0 || item.HasRune)) {
    const value = Math.min(edit.rune.value, RUNE_LIMITS[edit.rune.type] ?? 0)

    item.AttributeTypes[2] = edit.rune.type > 0 ? edit.rune.type : 0
    item.Attributes[2] = edit.rune.type > 0 ? value : 0
    item.HasRune = edit.rune.type > 30
    item.RuneType = Math.max(0, edit.rune.type - 30)
    item.RuneValue = item.HasRune ? value : 0
  }

  if (edit.gem) {
    item.GemType = edit.gem.type
    item.GemValue = edit.gem.type > 0 ? edit.gem.value : 0
    item.HasGem = edit.gem.type > 0
    item.HasSocket = edit.gem.type > 0 || item.HasSocket
  }

  if (edit.enchantment !== undefined) {
    item.HasEnchantment = edit.enchantment
    item.Enchantment = edit.enchantment ? item.Enchantment || 1 : 0
  }
}

export function buildEditedItem(source: PlayerModel, playerClass: CharacterClass, index: number, current: ItemModel, edit: ItemEdit) {
  const candidate = edit.id ? findEquipmentCandidate(source, edit.id) : undefined

  if (edit.id && !candidate) return undefined

  // A generated item is already made for its wearer, cloning or morphing it would drop its name and picture
  const generated = edit.id?.startsWith('best:') ? candidate : undefined
  const item = generated ?? (candidate ? ModelUtils.morphItemForCharacter(playerClass, index, candidate.clone()) : current.clone())
  const extras = edit.extras === EQUIPPED_EXTRAS ? current : edit.extras ? findEquipmentCandidate(source, edit.extras) : undefined

  if (extras) {
    copyExtras(item, extras)

    item.ExtrasFromEquipped = edit.extras === EQUIPPED_EXTRAS
  }

  editItem(item, edit)

  return item
}

function findEquipmentCandidate(source: PlayerModel, id: string) {
  const [pool, key, type, itemClass, characterClass] = id.split(':')

  if (pool === 'best') {
    return source.MaximumItemLevel ? buildBestItem(source.MaximumItemLevel, key as ItemVariant, Number(type), Number(itemClass), Number(characterClass)) : undefined
  }

  if (!source.Inventory) return undefined

  if (pool === 'dummy') {
    return source.Inventory.Dummy[key as AnyEquipmentSlot]
  }

  return LIST_POOLS[pool as 'backpack' | 'shop']?.(source.Inventory)[Number(key)]
}

export function getArmorValue(item: ItemModel) {
  return item.Type > 1 && item.Type < 8 ? item.Armor : 0
}

export function getAverageItemLevel(player: PlayerModel) {
  let total = 0
  let count = 0

  // Items without an item level are left out
  for (const slot of EQUIPMENT_SLOTS) {
    const level = player.Items[slot]?.ItemLevel

    if (level) {
      total += level
      count++
    }
  }

  return count > 0 ? Math.round(total / count) : null
}

export function getMaximumItemLevel(player: PlayerModel) {
  if (player.MaximumItemLevel) return player.MaximumItemLevel

  // Other players only have the aura when their deeds were captured
  const aura = player.Toilet.Aura ?? player.Deeds?.Progress?.Aura
  if (aura === undefined) return null

  return Calculations.maximumItemLevel(player.Level, aura, player.Runes.Quality)
}

export function isItemDated(item: ItemModel, maximumItemLevel: number) {
  return maximumItemLevel - item.ItemLevel >= 12
}

function copyExtras(item: ItemModel, source: ItemModel) {
  item.upgradeTo(source.Upgrades)

  item.GemType = source.GemType
  item.GemValue = source.GemValue
  item.HasGem = source.HasGem
  item.HasSocket = source.HasSocket

  item.Enchantment = source.Enchantment
  item.HasEnchantment = source.HasEnchantment

  if (source.HasRune) {
    item.AttributeTypes[2] = source.AttributeTypes[2]
    item.Attributes[2] = source.Attributes[2]
  } else if (item.HasRune) {
    item.AttributeTypes[2] = 0
    item.Attributes[2] = 0
  }

  item.HasRune = item.AttributeTypes[2] > 30
  item.RuneType = Math.max(0, item.AttributeTypes[2] - 30)
  item.RuneValue = item.HasRune ? item.Attributes[2] : 0
}

function readAttributeTotals(character: PlayerModel) {
  return PlayerModel.ATTRIBUTES.map((attribute) => character[attribute].Total)
}

function evaluateCharacters(player: PlayerModel, characters: PlayerModel[]) {
  for (const character of characters) {
    for (const attribute of PlayerModel.ATTRIBUTES) {
      character[attribute].Bonus = undefined
    }

    if (character instanceof CompanionModel) {
      character.evaluateCommon(player)
    } else {
      character.evaluateCommon()
    }
  }
}
