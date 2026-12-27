import { formatDate, formatSpacedNumber } from '@utils/formatting'
import { type useLocalize } from '@utils/localization'
import { compact, sum } from '@utils/utils'
import { type ItemModel } from '~/core/models/item'
import { type PlayerModel } from '~/core/models/player'

type AttributeKey = 'strength' | 'dexterity' | 'intelligence' | 'constitution' | 'luck'

type ResourceKey = 'gold' | 'mushrooms' | 'lucky_coins' | 'hourglasses' | 'experience' | 'honor' | AttributeKey | 'wood' | 'stone' | 'metal' | 'arcane' | 'souls' | 'shadow_food' | 'light_food' | 'earth_food' | 'fire_food' | 'water_food' | 'runes'

type ResourceCategoryKey = 'character' | 'attributes' | 'pets' | 'blacksmith' | 'fortress'

export type TallyFilter = 'all' | 'items' | 'epics' | ResourceKey

export type TallyResource = {
  key: ResourceKey
  category?: ResourceCategoryKey
  image?: `/${string}`
  read: (player: PlayerModel) => number | undefined
}

export type TallyState = {
  identifier: string
  amounts: Record<ResourceKey, number>
  items: ItemModel[]
}

export type TallyAmount = {
  resource: TallyResource
  value: number
}

export type TallyChange = {
  time: number
  amounts: TallyAmount[]
  gained: ItemModel[]
  lost: ItemModel[]
  sold: ItemModel[]
}

type ItemsWorth = {
  gold: number
  metal: number
  arcane: number
}

type TallyRow = {
  key: ResourceKey | 'items'
  image?: string
  start?: number
  current?: number
  earned?: number
  spent?: number
}

export type TallyCategory = {
  key: ResourceCategoryKey | 'found_items' | 'sold_items'
  hasStart: boolean
  rows: TallyRow[]
}

export const RESOURCES: TallyResource[] = [
  {
    key: 'gold',
    category: 'character',
    image: '/res/icon_gold.png',
    read: function (player) {
      return player.Gold
    }
  },
  {
    key: 'mushrooms',
    category: 'character',
    image: '/res/mushroom.png',
    read: function (player) {
      return player.Mushrooms?.Current
    }
  },
  {
    key: 'lucky_coins',
    category: 'character',
    image: '/res/rewards/lucky_coin.webp',
    read: function (player) {
      return player.Coins
    }
  },
  {
    key: 'hourglasses',
    category: 'character',
    image: '/res/hourglass.png',
    read: function (player) {
      return player.Hourglass
    }
  },
  {
    key: 'experience',
    category: 'character',
    image: '/res/rewards/xp.webp',
    read: function (player) {
      return player.XPTotal
    }
  },
  {
    key: 'honor',
    category: 'character',
    image: '/res/player/honor.webp',
    read: function (player) {
      return player.Honor
    }
  },
  {
    key: 'strength',
    category: 'attributes',
    read: function (player) {
      return player.Strength.Base
    }
  },
  {
    key: 'dexterity',
    category: 'attributes',
    read: function (player) {
      return player.Dexterity.Base
    }
  },
  {
    key: 'intelligence',
    category: 'attributes',
    read: function (player) {
      return player.Intelligence.Base
    }
  },
  {
    key: 'constitution',
    category: 'attributes',
    read: function (player) {
      return player.Constitution.Base
    }
  },
  {
    key: 'luck',
    category: 'attributes',
    read: function (player) {
      return player.Luck.Base
    }
  },
  {
    key: 'wood',
    category: 'fortress',
    image: '/res/buildings/wood.webp',
    read: function (player) {
      return (player.Fortress.Wood ?? 0) + (player.Fortress.SecretWood ?? 0)
    }
  },
  {
    key: 'stone',
    category: 'fortress',
    image: '/res/buildings/stone.webp',
    read: function (player) {
      return (player.Fortress.Stone ?? 0) + (player.Fortress.SecretStone ?? 0)
    }
  },
  {
    key: 'metal',
    category: 'blacksmith',
    image: '/res/icon_metal.png',
    read: function (player) {
      return player.Metal
    }
  },
  {
    key: 'arcane',
    category: 'blacksmith',
    image: '/res/icon_crystal.png',
    read: function (player) {
      return player.Crystals
    }
  },
  {
    key: 'souls',
    category: 'fortress',
    image: '/res/buildings/souls.webp',
    read: function (player) {
      return player.Underworld?.Souls
    }
  },
  {
    key: 'shadow_food',
    category: 'pets',
    image: '/res/pets/food0.png',
    read: function (player) {
      return player.Pets?.ShadowFood
    }
  },
  {
    key: 'light_food',
    category: 'pets',
    image: '/res/pets/food1.png',
    read: function (player) {
      return player.Pets?.LightFood
    }
  },
  {
    key: 'earth_food',
    category: 'pets',
    image: '/res/pets/food2.png',
    read: function (player) {
      return player.Pets?.EarthFood
    }
  },
  {
    key: 'fire_food',
    category: 'pets',
    image: '/res/pets/food3.png',
    read: function (player) {
      return player.Pets?.FireFood
    }
  },
  {
    key: 'water_food',
    category: 'pets',
    image: '/res/pets/food4.png',
    read: function (player) {
      return player.Pets?.WaterFood
    }
  },
  {
    key: 'runes',
    image: '/res/rewards/rune.webp',
    read: function (player) {
      return player.Idle?.Runes
    }
  }
]

const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  strength: 'general.attribute1',
  dexterity: 'general.attribute2',
  intelligence: 'general.attribute3',
  constitution: 'general.attribute4',
  luck: 'general.attribute5'
}

// Full translation key, the game's own texts already name the attributes
export function getResourceLabel(key: ResourceKey | 'items') {
  return key in ATTRIBUTE_LABELS ? ATTRIBUTE_LABELS[key as AttributeKey] : `tally.resources.${key}`
}

export function readTallyState(player: PlayerModel): TallyState {
  const amounts = {} as Record<ResourceKey, number>

  for (const resource of RESOURCES) {
    amounts[resource.key] = Math.trunc(resource.read(player) ?? 0)
  }

  return {
    identifier: player.Identifier,
    amounts,
    items: listItems(player)
  }
}

export function getStateSnapshot(player: PlayerModel) {
  const state = readTallyState(player)

  return {
    ...state,
    items: state.items.map(getItemKey)
  }
}

export function createTallyChange(start: TallyState, previous: TallyState, current: TallyState, time: number): TallyChange | null {
  const amounts = RESOURCES.map((resource): TallyAmount => ({
    resource,
    value: current.amounts[resource.key] - previous.amounts[resource.key]
  })).filter((amount) => amount.value !== 0)

  const gained = findMissingItems(current.items, previous.items)
  const lost = findMissingItems(previous.items, current.items)

  if (amounts.length === 0 && gained.length === 0 && lost.length === 0) return null

  return {
    time,
    amounts,
    gained,
    lost,
    sold: getSoldItems(lost, getFoundItems(start, previous), amounts)
  }
}

export function createResourceCategory(key: ResourceCategoryKey, start: TallyState | null, current: TallyState | null, changes: TallyChange[]): TallyCategory {
  return {
    key,
    hasStart: true,
    rows: RESOURCES.filter((resource) => resource.category === key).map((resource) => {
      const values = changes.map((change) => getAmount(change, resource.key))

      return {
        key: resource.key,
        image: resource.image,
        start: start?.amounts[resource.key],
        current: current?.amounts[resource.key],
        earned: sum(values.filter((value) => value > 0)),
        spent: sum(values.filter((value) => value < 0))
      }
    })
  }
}

export function hideUnchanged(categories: TallyCategory[]) {
  return categories
    .map((category) => ({
      ...category,
      // A resource that was earned and spent again stays, even when its difference is 0
      rows: category.rows.filter((row) => (category.hasStart ? row.earned || row.spent : row.current))
    }))
    .filter((category) => category.rows.length > 0)
}

export function createFoundItemsCategory(start: TallyState | null, current: TallyState | null) {
  if (!start || !current) return createItemsCategory('found_items')

  const items = getFoundItems(start, current)

  return createItemsCategory('found_items', items.length, getItemsWorth(items))
}

export function createSoldItemsCategory(start: TallyState | null, changes: TallyChange[]) {
  if (!start) return createItemsCategory('sold_items')

  const sales = changes.filter((change) => change.sold.length > 0)

  return createItemsCategory('sold_items', sum(sales.map((change) => change.sold.length)), {
    gold: sum(sales.map((change) => getGain(change.amounts, 'gold'))),
    metal: sum(sales.map((change) => getGain(change.amounts, 'metal'))),
    arcane: sum(sales.map((change) => getGain(change.amounts, 'arcane')))
  })
}

function createItemsCategory(key: 'found_items' | 'sold_items', count?: number, worth?: ItemsWorth): TallyCategory {
  return {
    key,
    hasStart: false,
    rows: [
      {
        key: 'items',
        image: '/res/rewards/item.webp',
        current: count
      },
      {
        key: 'gold',
        image: '/res/icon_gold.png',
        current: worth?.gold
      },
      {
        key: 'metal',
        image: '/res/icon_metal.png',
        current: worth?.metal
      },
      {
        key: 'arcane',
        image: '/res/icon_crystal.png',
        current: worth?.arcane
      }
    ]
  }
}

function getFoundItems(start: TallyState, current: TallyState) {
  return findMissingItems(current.items, start.items)
}

function getSoldItems(lost: ItemModel[], found: ItemModel[], amounts: TallyAmount[]) {
  const isSale = getGain(amounts, 'gold') > 0 || getGain(amounts, 'metal') > 0 || getGain(amounts, 'arcane') > 0
  if (!isSale) return []

  const others = findMissingItems(lost, found)

  return lost.filter((item) => !others.includes(item))
}

function getGain(amounts: TallyAmount[], key: ResourceKey) {
  return Math.max(0, amounts.find((amount) => amount.resource.key === key)?.value ?? 0)
}

function getItemsWorth(items: ItemModel[]): ItemsWorth {
  return {
    gold: Math.trunc(sum(items.map((item) => item.SellPrice.Gold))),
    metal: sum(items.map((item) => item.DismantlePrice.Metal)),
    arcane: sum(items.map((item) => item.DismantlePrice.Crystal))
  }
}

function getAmount(change: TallyChange, key: ResourceKey) {
  return change.amounts.find((amount) => amount.resource.key === key)?.value ?? 0
}

export function createTallyCSV(start: TallyState, current: TallyState, changes: TallyChange[], localize: ReturnType<typeof useLocalize>) {
  const amounts = RESOURCES.map((resource) => changes.map((change) => getAmount(change, resource.key)))

  const rows = [
    [localize('time'), ...RESOURCES.map((resource) => localize.global(getResourceLabel(resource.key))), localize('csv.items_gained'), localize('csv.items_lost')],
    [localize('start_amount'), ...RESOURCES.map((resource) => start.amounts[resource.key]), '', ''],
    [localize('difference'), ...amounts.map((values) => sum(values)), '', ''],
    [localize('csv.plus'), ...amounts.map((values) => sum(values.filter((value) => value > 0))), '', ''],
    [localize('csv.minus'), ...amounts.map((values) => sum(values.filter((value) => value < 0))), '', ''],
    [localize('current_amount'), ...RESOURCES.map((resource) => current.amounts[resource.key]), '', ''],
    [],
    ...[...changes].reverse().map((change) => [formatTime(change.time), ...RESOURCES.map((resource) => getAmount(change, resource.key) || ''), listItemNames(change.gained), listItemNames(change.lost)])
  ]

  return rows.map((row) => JSON.stringify(row).slice(1, -1)).join('\n')
}

function listItemNames(items: ItemModel[]) {
  return items.map((item) => item.Name).join(', ')
}

export function formatTime(time: number) {
  return `${formatDate(time, true, false)} ${new Date(time).toLocaleTimeString('en-GB')}`
}

export function formatDifference(value: number) {
  return value > 0 ? `+${formatSpacedNumber(value)}` : formatSpacedNumber(value)
}

function listItems(player: PlayerModel) {
  const inventory = player.Inventory
  const equipment = [player.Items, inventory.Dummy, inventory.Bert, inventory.Mark, inventory.Kunigunde]

  return compact([...equipment.flatMap((items) => Object.values(items)), ...inventory.Backpack, ...inventory.Chest]).filter((item) => item.Type > 0)
}

// Gems, enchantments, runes and upgrades change the other values of the same item
function getItemKey(item: ItemModel) {
  return [item.Type, item.PicIndex, item.AttributeTypes[0], item.AttributeTypes[1]].join('_')
}

function findMissingItems(items: ItemModel[], others: ItemModel[]) {
  const keys = others.map(getItemKey)

  return items.filter((item) => {
    const index = keys.indexOf(getItemKey(item))
    if (index === -1) return true

    keys.splice(index, 1)

    return false
  })
}
