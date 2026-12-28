export type RuneKey = 'GOLD' | 'EPIC_FIND' | 'ITEM_QUALITY' | 'XP' | 'HEALTH' | 'SINGLE_RESISTANCE' | 'TOTAL_RESISTANCE' | 'ELEMENTAL_DAMAGE'

const RUNE_CAPS: Record<RuneKey, number> = {
  GOLD: 50,
  EPIC_FIND: 50,
  ITEM_QUALITY: 5,
  XP: 10,
  HEALTH: 15,
  SINGLE_RESISTANCE: 75,
  TOTAL_RESISTANCE: 25,
  ELEMENTAL_DAMAGE: 60
}

export const RUNE_POWER_MIN = 3
export const RUNE_POWER_MAX = 150

export function getRuneRange(key: RuneKey, power: number, epic: boolean) {
  const cap = RUNE_CAPS[key]
  const normalCap = key === 'ITEM_QUALITY' ? Math.ceil(cap / 2) : cap / 2
  const limit = epic ? cap : normalCap

  const min = Math.round(Math.min(limit, 1 + ((normalCap - 1) * power) / 75))
  const max = Math.round(Math.min(limit, (cap * power) / 100))

  return { min, max: Math.max(min, max) }
}

function getLowestPower(key: RuneKey, value: number) {
  if (value < 1) return 0

  const target = Math.min(value, RUNE_CAPS[key])

  let power = RUNE_POWER_MIN
  while (getRuneRange(key, power, true).max < target) power++

  return power
}

export const RUNE_VALUE = {
  GOLD: (rune: number) => getLowestPower('GOLD', rune),
  EPIC_FIND: (rune: number) => getLowestPower('EPIC_FIND', rune),
  ITEM_QUALITY: (rune: number) => getLowestPower('ITEM_QUALITY', rune),
  XP: (rune: number) => getLowestPower('XP', rune),
  HEALTH: (rune: number) => getLowestPower('HEALTH', rune),
  SINGLE_RESISTANCE: (rune: number) => getLowestPower('SINGLE_RESISTANCE', rune),
  TOTAL_RESISTANCE: (rune: number) => getLowestPower('TOTAL_RESISTANCE', rune),
  ELEMENTAL_DAMAGE: (rune: number) => getLowestPower('ELEMENTAL_DAMAGE', rune)
}
