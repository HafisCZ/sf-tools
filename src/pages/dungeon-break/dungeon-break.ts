import { formatSpacedNumber } from '@utils/formatting'
import { globalLocalize } from '@utils/localization'
import { scaleValue, sum } from '@utils/utils'
import { ItemModel } from '~/core/models/item'
import { PlayerModel } from '~/core/models/player'
import { ModelUtils, type SimulatorData } from '~/core/models/utils'
import { Calculations } from '~/playa/calculations'
import { copyDungeonSharedValues, DUNGEON_COMPANION_CLASSES, DUNGEON_DATA, getDungeon, getDungeonExperience, getDungeonName, getDungeonTries, isDungeonUnlocked, PREVIOUS_DUNGEONS, type Dungeon, type DungeonEntry, type DungeonId, type DungeonProgress, type DungeonResult, type DungeonWorld } from '~/sim/data/dungeons'
import { preparePlayerData } from '~/sim/debug'
import { applyEquipmentSwaps, EQUIPMENT_SLOTS, getArmorValue, LIFE_POTION_SIZE, LIFE_POTION_TYPE, type CharacterState, type EquipmentSwaps } from '~/sim/equipment'
import { ASSASSIN, CONFIG } from '~/sim/workers/base'

export type BreakGroup = Exclude<DungeonWorld, 'tower' | 'class'>

export type BreakStatus = 'win' | 'blocked' | 'never' | 'none' | 'locked'

export type MushroomCost = 'average' | 'certain'

export type RemainingDungeon = {
  dungeon: Dungeon
  done: number
  open: boolean
  entries: DungeonEntry[]
}

export type BreakBoss = {
  entry: DungeonEntry
  experience: number
  chance: number | null
  clean: number
  free: number | null
  cost: number
  status: BreakStatus
}

export type BreakDungeon = RemainingDungeon & {
  group: BreakGroup
  bosses: BreakBoss[]
  reachable: boolean
  included: boolean
  potential: number
  current: number
  mushrooms: number
  winnable: number
  complete: boolean
}

export type BreakFight = {
  dungeon: BreakDungeon
  boss: BreakBoss
}

export type BreakOptions = {
  threshold: number
  excluded: Set<DungeonId>
  cost: MushroomCost
  level: number
  xp: number
  progress: DungeonProgress
}

export type BreakModifiers = {
  enchantmentsAndPotions: boolean
  equipment: boolean
  levels: number | null
  attributes: (number | null)[]
}

export type BreakEquipment = {
  source: PlayerModel
  swaps: EquipmentSwaps[]
  state: CharacterState
}

export const FIGHTER_NAME_KEYS = ['dungeons.player', 'general.companion1', 'general.companion2', 'general.companion3']

export function formatExperience(value: number) {
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)} B`
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)} M`

  return formatSpacedNumber(Math.round(value))
}

export function formatMushrooms(value: number) {
  const mushrooms = Math.ceil(value - 1e-9)

  return mushrooms > 9999 ? `${(Math.ceil(mushrooms / 100) / 10).toFixed(1).replace(/\.0$/, '')}K` : String(mushrooms)
}

export function formatChance(chance: number) {
  return chance >= 0.99995 ? '100%' : `${(chance * 100).toFixed(2)}%`
}

export function getFightKey({ dungeon, boss }: DungeonEntry) {
  return `${dungeon.id}:${boss.pos}`
}

function getUnlockName(dungeon: Dungeon) {
  const name = getDungeonName(dungeon)

  return dungeon.world === 'shadow' ? `${globalLocalize('general.dungeon_shadow')} ${name}` : name
}

export function getUnlockText(dungeon: Dungeon) {
  const level = dungeon.conditions?.level
  const dungeons = dungeon.conditions?.dungeons ?? []

  if (dungeons.length === 0) return level ? globalLocalize('general.level_value', { level }) : ''
  if (dungeons.length > 1) return globalLocalize('dungeon_break.unlock.after_range', { from: getDungeon(dungeons[0].id).pos, to: getDungeon(dungeons[dungeons.length - 1].id).pos })

  const floor = dungeons[0].floor
  const required = getDungeon(dungeons[0].id)
  const name = getUnlockName(required)

  if (floor === 0) return level ? globalLocalize('dungeon_break.unlock.level_open', { level, name }) : globalLocalize('dungeon_break.unlock.open', { name })
  if (floor < Object.keys(required.floors).length) return globalLocalize('dungeon_break.unlock.floors', { count: floor, name })

  return level ? globalLocalize('dungeon_break.unlock.level_after', { level, name }) : globalLocalize('dungeon_break.unlock.after', { name })
}

export function createBreakFighters(character: PlayerModel): (PlayerModel | null)[] {
  const data = ModelUtils.toSimulatorData(character, true)

  if (!Array.isArray(data)) {
    return [preparePlayerData(data), null, null, null]
  }

  const [player, ...companions] = data.map((item) => preparePlayerData(item))

  for (const [index, companion] of companions.entries()) {
    companion.Class = DUNGEON_COMPANION_CLASSES[index]

    copyDungeonSharedValues(companion, player)
  }

  return [player, ...companions]
}

export function setFightersLevel(fighters: (PlayerModel | null)[], level: number) {
  return fighters.map((fighter) => fighter && Object.assign(structuredClone(fighter), { Level: level }))
}

export function applyBreakModifiers(fighters: (PlayerModel | null)[], equipment: BreakEquipment, modifiers: BreakModifiers) {
  if (!modifiers.enchantmentsAndPotions && !modifiers.equipment && !modifiers.attributes.some(Boolean)) {
    return fighters
  }

  const before = listFighterData(applyEquipmentSwaps(equipment.source, equipment.swaps, equipment.state))
  const after = listFighterData(applyEquipmentSwaps(equipment.source, equipment.swaps, equipment.state, (player, characters) => modifyCharacters(player, characters, modifiers)))

  return fighters.map((fighter, index) => (fighter && before[index] && after[index] ? changeFighter(fighter, before[index], after[index]) : fighter))
}

function listFighterData(player: PlayerModel) {
  const data = ModelUtils.toSimulatorData(player, true)

  return Array.isArray(data) ? data : [data]
}

function modifyCharacters(player: PlayerModel, characters: PlayerModel[], modifiers: BreakModifiers) {
  if (modifiers.equipment) {
    for (const companion of characters.slice(1)) {
      giveEquipment(player, companion)
    }
  }

  const mainType = PlayerModel.ATTRIBUTE_TO_TYPE[CONFIG.fromID(player.Class).Attribute]

  for (const character of characters) {
    if (modifiers.enchantmentsAndPotions) {
      for (const item of Object.values(character.Items)) {
        item.HasEnchantment = true
        item.Enchantment = item.Enchantment || 1
      }

      character.Potions = Object.assign(
        [mainType, PlayerModel.ATTRIBUTE_TO_TYPE.Constitution, LIFE_POTION_TYPE].map((type) => ({ Type: type, Size: LIFE_POTION_SIZE })),
        { Life: LIFE_POTION_SIZE }
      )
    }

    PlayerModel.ATTRIBUTES.forEach((attribute, index) => {
      character[attribute].Base += modifiers.attributes[index] ?? 0
    })
  }
}

function giveEquipment(player: PlayerModel, companion: PlayerModel) {
  const from = CONFIG.fromID(player.Class)
  const to = CONFIG.fromID(companion.Class)
  const fromType = PlayerModel.ATTRIBUTE_TO_TYPE[from.Attribute]
  const toType = PlayerModel.ATTRIBUTE_TO_TYPE[to.Attribute]

  let armor = 0

  for (const slot of EQUIPMENT_SLOTS) {
    const item = player.Items[slot]

    if (!item || slot === 'Wpn2') continue

    const copy = copyItemForAttribute(item, fromType, toType)

    companion.Items[slot] = copy
    armor += getArmorValue(copy)
  }

  const weapon = companion.Items.Wpn1

  weapon.DamageMin = scaleValue(weapon.DamageMin, from.WeaponMultiplier, to.WeaponMultiplier)
  weapon.DamageMax = scaleValue(weapon.DamageMax, from.WeaponMultiplier, to.WeaponMultiplier)

  companion.Armor = scaleValue(armor, from.MaximumDamageReduction, to.MaximumDamageReduction)
}

function copyItemForAttribute(item: ItemModel, from: number, to: number) {
  // clone() rebuilds the item from its raw data, which drops upgrades, runes and gems set in the Character tab
  const copy: ItemModel = Object.assign(Object.create(ItemModel.prototype), item)

  copy.Attributes = [...item.Attributes]
  copy.AttributeTypes = item.AttributeTypes.map((type) => (type === from ? to : type === from + 20 ? to + 20 : type))

  return copy
}

const RUNE_KEYS = ['Health', 'ResistanceFire', 'ResistanceCold', 'ResistanceLightning'] as const

function changeFighter(fighter: PlayerModel, before: SimulatorData, after: SimulatorData) {
  const result = structuredClone(fighter)

  for (const attribute of PlayerModel.ATTRIBUTES) {
    result[attribute].Total += after[attribute].Total - before[attribute].Total
  }

  result.Armor += after.Armor - before.Armor

  for (const key of RUNE_KEYS) {
    result.Runes[key] += after.Runes[key] - before.Runes[key]
  }

  if (after.Potions.Life !== before.Potions.Life) {
    result.Potions.Life = after.Potions.Life
  }

  if (after.Items.Hand.HasEnchantment !== before.Items.Hand.HasEnchantment) {
    result.Items.Hand.HasEnchantment = after.Items.Hand.HasEnchantment
  }

  // Every other class has an unused, emptied second weapon
  const slots = result.Class === ASSASSIN ? (['Wpn1', 'Wpn2'] as const) : (['Wpn1'] as const)

  for (const slot of slots) {
    const weapon = result.Items[slot]
    const was = before.Items[slot]
    const now = after.Items[slot]

    if (!weapon) continue

    weapon.DamageMin += now.DamageMin - was.DamageMin
    weapon.DamageMax += now.DamageMax - was.DamageMax

    if (now.HasEnchantment !== was.HasEnchantment) {
      weapon.HasEnchantment = now.HasEnchantment
    }

    if (now.AttributeTypes[2] !== was.AttributeTypes[2] || now.Attributes[2] !== was.Attributes[2]) {
      weapon.AttributeTypes[2] = now.AttributeTypes[2]
      weapon.Attributes[2] = now.Attributes[2]
    }
  }

  return result
}

export function listRemainingDungeons(progress: DungeonProgress) {
  const dungeons: RemainingDungeon[] = []

  for (const dungeon of [...DUNGEON_DATA].sort((a, b) => a.pos - b.pos)) {
    const floors = Object.values(dungeon.floors)
    const value = progress.get(dungeon.id) ?? -1
    const done = Math.max(0, value)

    if (done >= floors.length || getDungeonExperience({ dungeon, boss: floors[0] }) === 0) continue

    dungeons.push({ dungeon, done, open: value >= 0, entries: floors.slice(done).map((boss) => ({ dungeon, boss })) })
  }

  return dungeons
}

function getSavedFloors(progress: DungeonProgress): DungeonProgress {
  return new Map([...progress].map(([id, value]) => [id, Math.max(0, value)]))
}

const CLEAN_HEALTH = 0.9

export function getCleanWinShare({ score, iterations, playersHealths }: DungeonResult) {
  if (score === 0 || playersHealths.length === 0) return 0

  const clean = playersHealths.filter((health) => health > CLEAN_HEALTH).length / playersHealths.length

  return Math.min(1, clean / (score / iterations))
}

function getTries(chance: number, cost: MushroomCost) {
  const tries = getDungeonTries(chance)

  return cost === 'average' ? tries.average : tries.certain
}

function planDungeon(source: RemainingDungeon, results: Map<string, DungeonResult>, threshold: number, locked: boolean, cost: MushroomCost) {
  const hasFreeFights = source.dungeon.id === 'twister' || source.dungeon.id === 'sandstorm'

  let stopped = false
  let previousClean = 0

  return source.entries.map((entry): BreakBoss => {
    const result = results.get(getFightKey(entry))
    const chance = result ? result.score / result.iterations : null
    const experience = getDungeonExperience(entry)

    if (locked) {
      return { entry, experience, chance, clean: 0, free: null, cost: 0, status: 'locked' }
    }

    if (stopped || !result || chance === null || chance === 0 || chance < threshold) {
      stopped = true

      return { entry, experience, chance, clean: 0, free: null, cost: 0, status: chance === null ? 'none' : chance === 0 ? 'never' : 'blocked' }
    }

    const tries = getTries(chance, cost)

    if (!hasFreeFights) {
      return { entry, experience, chance, clean: 0, free: null, cost: tries, status: 'win' }
    }

    // A win above 90% HP on the floor before makes the first fight here free, retries after a loss are always paid
    const free = previousClean
    const clean = getCleanWinShare(result)

    previousClean = clean

    return { entry, experience, chance, clean, free, cost: tries - free, status: 'win' }
  })
}

export function planBreak(dungeons: RemainingDungeon[], results: Map<string, DungeonResult>, { threshold, excluded, cost, level, xp, progress }: BreakOptions) {
  const plans = new Map<DungeonId, BreakBoss[]>()
  const done = getSavedFloors(progress)

  let experience = 0
  let opened = true

  while (opened) {
    opened = false

    const state = { level: getLevelAfter(level, xp, experience), progress, done }

    for (const source of dungeons) {
      const { id } = source.dungeon

      if (plans.has(id) || !isDungeonUnlocked(source.dungeon, state)) continue

      const bosses = planDungeon(source, results, threshold, false, cost)

      plans.set(id, bosses)
      opened = true

      if (excluded.has(id)) continue

      const won = bosses.filter((boss) => boss.status === 'win')

      experience += sum(won.map((boss) => boss.experience))
      done.set(id, source.done + won.length)
    }
  }

  return dungeons.map((source): BreakDungeon => {
    const bosses = plans.get(source.dungeon.id) ?? planDungeon(source, results, threshold, true, cost)
    const counted = bosses.filter((boss) => boss.status === 'win')

    return {
      ...source,
      group: source.dungeon.world as BreakGroup,
      bosses,
      reachable: plans.has(source.dungeon.id),
      included: !excluded.has(source.dungeon.id),
      potential: sum(bosses.map((boss) => boss.experience)),
      current: sum(counted.map((boss) => boss.experience)),
      mushrooms: sum(counted.map((boss) => boss.cost)),
      winnable: counted.length,
      complete: counted.length === bosses.length
    }
  })
}

export function orderFights(dungeons: BreakDungeon[], progress: DungeonProgress, level: number, xp: number) {
  const chains = new Map<DungeonId, BreakFight[]>()

  for (const dungeon of dungeons) {
    if (!dungeon.included) continue

    const previous = PREVIOUS_DUNGEONS[dungeon.dungeon.id]
    const chain = (previous && chains.get(previous)) || []

    for (const boss of dungeon.bosses) {
      if (boss.status === 'win') {
        chain.push({ dungeon, boss })
      }
    }

    chains.set(dungeon.dungeon.id, chain)
  }

  const pending = [...new Set(chains.values())].filter((chain) => chain.length > 0)
  const done = getSavedFloors(progress)
  const order: BreakFight[] = []

  let experience = 0

  while (pending.length > 0) {
    const state = { level: getLevelAfter(level, xp, experience), progress, done }

    let best = { chain: -1, length: 0, ratio: -1 }

    for (const [index, chain] of pending.entries()) {
      if (!isDungeonUnlocked(chain[0].dungeon.dungeon, state)) continue

      let chainExperience = 0
      let cost = 0

      for (const [length, fight] of chain.entries()) {
        chainExperience += fight.boss.experience
        cost += fight.boss.cost

        const ratio = chainExperience / cost

        if (ratio > best.ratio) {
          best = { chain: index, length: length + 1, ratio }
        }
      }
    }

    if (best.chain === -1) break

    for (const fight of pending[best.chain].splice(0, best.length)) {
      const { id } = fight.dungeon.dungeon

      experience += fight.boss.experience
      done.set(id, (done.get(id) ?? 0) + 1)
      order.push(fight)
    }

    if (pending[best.chain].length === 0) {
      pending.splice(best.chain, 1)
    }
  }

  return order
}

export function spendMushrooms(order: BreakFight[], mushrooms: number) {
  let spent = 0
  let experience = 0
  let fights = 0

  for (const { boss } of order) {
    if (spent + boss.cost > mushrooms + 1e-9) break

    spent += boss.cost
    experience += boss.experience
    fights++
  }

  return { fights, experience }
}

export function getLevelAfter(level: number, xp: number, experience: number) {
  let current = Math.max(1, level)
  let rest = Math.max(0, xp) + experience

  while (rest >= Calculations.experienceNextLevel(current)) {
    rest -= Calculations.experienceNextLevel(current)
    current++
  }

  return current + rest / Calculations.experienceNextLevel(current)
}
