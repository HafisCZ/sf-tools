import { formatSpacedNumber } from '@utils/formatting'
import { Calculations } from '~/playa/calculations'
import { ItemGenerator, type CLASS_ITEMS } from '~/playa/items'
import { CONFIG } from '~/sim/workers/base'

type FormulaField = {
  value: string
  label: string
}

export type FormulaPart = string | FormulaField

export type Formula = {
  parts: FormulaPart[]
  note?: string
}

type FormulaInputs = {
  level: number
  mount: number
  book: number
  tower: number
  guildGold: number
  guildExperience: number
  hydra: number
  goldRune: number
  experienceRune: number
  qualityRune: number
  gemMine: number
  academy: number
  goldPit: number
  gate: number
  torture: number
  thirst: number
  stars: number
  enemyLevel: number
  woodCapacity: number
  stoneCapacity: number
  soulsHourly: number
  goldScroll: boolean
  experienceScroll: boolean
  arcaneMagnet: boolean
  goldEvent: boolean
  experienceEvent: boolean
  fortressEvent: boolean
  forgeEvent: boolean
}

// Texts are always in English, the formulas are not translated
export function getRewardFormulas(inputs: FormulaInputs) {
  const level = field(inputs.level, 'Level')
  const gold = goldField(inputs.level)
  const experience = field(Calculations.experienceNextLevel(inputs.level), 'XP for next level')
  const baseExperience = field(Calculations.experienceBase(inputs.level), 'Base XP')
  const reduction = inputs.level > 99 ? formula` / e^( 0.006018066 × ( ${level} - 99 ) )` : []

  const tower = percent(inputs.tower, 'Tower')
  const guildGold = percent(inputs.guildGold, 'Guild Gold')
  const goldRune = percent(inputs.goldRune, 'Gold Rune')
  const guildExperience = percent(inputs.guildExperience, 'Guild XP')
  const book = percent(inputs.book, 'Scrapbook')
  const experienceRune = percent(inputs.experienceRune, 'XP Rune')

  const goldEvent = factor(inputs.goldEvent, 5, 'Gold event')
  const experienceEvent = factor(inputs.experienceEvent, 2, 'XP event')
  const fortressEvent = factor(inputs.fortressEvent, 2, 'Fortress event')
  const forgeEvent = factor(inputs.forgeEvent, 2, 'Forge event')
  const goldScroll = factor(inputs.goldScroll, 1.1, "The Grave Robber's Prayer")
  const experienceScroll = factor(inputs.experienceScroll, 1.1, "Adventurer's Archaeological Aura")

  const questGold = formula` × ( 1 + ${tower} + ${guildGold} ) × ( 1 + ${goldRune} )${goldScroll}`
  const questGoldNote = 'At most 10 000 000 before Gold Rune and enchantment'
  const questExperience = formula`${reduction} × ( 1 + ${guildExperience} + ${book} ) × ( 1 + ${experienceRune} )${experienceScroll}`

  const expeditionGold = getExpeditionGold(inputs)
  const expeditionNote = inputs.level <= 557 ? 'At most 40 000 000 before the mount' : undefined

  const wood = field(factorValue(inputs.fortressEvent, 2) * Calculations.resourceWheel(inputs.woodCapacity), 'Wood from Wheel')
  const stone = field(factorValue(inputs.fortressEvent, 2) * Calculations.resourceWheel(inputs.stoneCapacity), 'Stone from Wheel')
  const arcane = field(factorValue(inputs.forgeEvent, 2) * Calculations.arcaneWheel(inputs.level), 'Arcane splinters from Wheel')
  const souls = field(2 * inputs.soulsHourly, 'Souls from Wheel')
  const arcaneMagnet = factor(inputs.arcaneMagnet, 1.1, 'Arcane magnet')
  const dices = ['/ 5', '', '× 5']

  const goldPit = field(inputs.goldPit, 'Gold Pit')
  const goldPitHourly = field(Calculations.goldPitHourly(inputs.level, inputs.goldPit), 'Per hour')
  const goldPitCapacity = field(Calculations.goldPitCapacity(inputs.level, inputs.goldPit), 'Capacity')
  const academyHourly = field(Calculations.experienceAcademyHourly(inputs.level, inputs.academy), 'Per hour')
  const academyMultiplier = field(Number(Calculations.experienceAcademyMultiplier(inputs.academy)), `Hours at Academy level ${inputs.academy}`)

  const priceLevel = Math.max(1, inputs.level - inputs.qualityRune)
  const priceGold = goldField(priceLevel, priceLevel !== inputs.level)
  const priceDiscount = inputs.level < 90 ? formula` × ( 1 + min( 1, ( 90 - ${level} ) / 10 ) )` : []
  const priceNote = priceLevel === inputs.level ? '' : 'Item Quality lowers the level'

  const enemyGold = goldField(inputs.enemyLevel, true)
  const enemyExperience = field(Calculations.experienceNextLevel(inputs.enemyLevel), `XP for next level at level ${inputs.enemyLevel}`)
  const gate = inputs.gate > 5 ? formula` × ( 1 + 20% × ( ${field(inputs.gate, 'Underworld Gate')} - 5 ) )` : []

  return {
    baseExperience: {
      parts: formula`${experience} / 0.75 / ( ${level} + 1 )`
    },
    environmentalReward: {
      parts: formula`${gold}`,
      note: atMost(10e6)
    },
    arenaGold: {
      parts: inputs.level > 95 ? formula`${gold} × 5 / 3 / ${field(Calculations.goldArenaMultiplier(inputs.level), arenaLabel(inputs.level))}` : formula`${level}`
    },
    arenaExperience: {
      parts: formula`${baseExperience} / 10${experienceEvent}`
    },
    guardDuty: {
      parts: formula`${gold} / 3 × ( 1 + ${tower} + ${guildGold} )${goldEvent}`,
      note: atMost(10e6)
    },
    dailyMission: {
      parts: formula`${baseExperience} × ( 1 + 25% × ${field(inputs.hydra, 'Hydra heads')} )${experienceEvent}`
    },
    dailyTasksGold: {
      parts: formula`${gold} × 40 / 3`
    },
    dailyTasksExperience: {
      parts: formula`${baseExperience} / 2${experienceEvent}`
    },
    guildFight: {
      parts: formula`${experience} × 15 / 16 / ( ${level} + 5 )`
    },
    habitat: {
      parts: formula`${experience} / 5${reduction}`
    },
    petFruit: {
      parts: [],
      note: '2 000 000 from level 632 on, 0 before'
    },
    eventTasksSmall: {
      parts: formula`${gold} × 20 / 3`
    },
    eventTasksLarge: {
      parts: formula`${gold} × 80 / 3`
    },
    calendarGold: [formula`${gold} × 2.5`, formula`${gold} × 25 / 3`].map(toFormula),
    calendarExperience: [15, 10, 5].map((divisor) => toFormula(formula`${experience} / ${String(divisor)}`)),
    expeditionGold: ['/ 5', '/ 10', ''].map((share) => ({
      parts: formula`${expeditionGold} ${share}`,
      note: expeditionNote
    })),
    expeditionExperience: {
      parts: formula`${baseExperience} × 1.38${reduction} × ( 1 + ${guildExperience} + ${book} + ${experienceRune} )${experienceScroll} × ( 1 + ${percent(100 * Number(Calculations.expeditionStarBonus(inputs.stars)), 'Stars')} ) × ${mountField(inputs.mount)} × ${field(inputs.thirst, 'Thirst')} / 25${experienceEvent}`
    },
    questGold: [
      {
        parts: formula`${gold} / 11${questGold}`,
        note: questGoldNote
      },
      {
        parts: formula`${gold} × 5 / 11${questGold}`,
        note: questGoldNote
      }
    ],
    questExperience: [formula`${baseExperience} / 11${questExperience}`, formula`${baseExperience} × 5 / 11${questExperience}`].map(toFormula),
    dungeon: {
      parts: formula`${enemyExperience} / 5`
    },
    towerEnemy: {
      parts: formula`${goldField(inputs.enemyLevel + 2, true)} × 7.5`
    },
    twisterGold: {
      parts: formula`${enemyGold} × 5 / 3`
    },
    twisterExperience: {
      parts: formula`${enemyExperience} / 50`,
      note: atMost(30e6)
    },
    underworldEnemy: {
      parts: formula`${field(Calculations.souls(inputs.enemyLevel, 0, 0), `Souls at level ${inputs.enemyLevel}`)} × ( 1 + 10% × ${field(inputs.torture, 'Torture Chamber')} )${gate}`
    },
    wheelBook: {
      parts: formula`${baseExperience} / 2${reduction}${experienceEvent}`
    },
    wheelBooks: {
      parts: formula`${baseExperience}${reduction}${experienceEvent}`
    },
    wheelWood: {
      parts: formula`${field(inputs.woodCapacity, 'Wood capacity')} × 3 / 100${fortressEvent}`
    },
    wheelStone: {
      parts: formula`${field(inputs.stoneCapacity, 'Stone capacity')} × 3 / 100${fortressEvent}`
    },
    wheelArcane: {
      parts: formula`${level} × 32 / 5${forgeEvent}`
    },
    wheelSouls: {
      parts: formula`${field(inputs.soulsHourly, 'Soul Extractor per hour')} × 2`
    },
    diceGold: dices.map((dice) => toFormula(formula`${gold} × 5 / 3 ${dice}${goldEvent}`)),
    diceWood: dices.map((dice) => toFormula(formula`${wood} × 2 ${dice}`)),
    diceStone: dices.map((dice) => toFormula(formula`${stone} × 2 ${dice}`)),
    diceArcane: dices.map((dice) => toFormula(formula`${arcane} × 2 ${dice}${arcaneMagnet}`)),
    diceSouls: dices.map((dice) => toFormula(formula`${souls} × 3 ${dice}`)),
    goldPitHourly: {
      parts: formula`${gold} × ${goldPit} / 75${inputs.goldPit > 15 ? formula` × ( 1 + ( ${goldPit} - 15 ) / 100 )` : []}`
    },
    goldPitCapacity: {
      parts: formula`${goldPitHourly} × max( 12, 2 × ${goldPit} )`,
      note: atMost(300e6)
    },
    goldPitTime: {
      parts: formula`${goldPitCapacity} / ${goldPitHourly}`,
      note: 'In hours'
    },
    academyHourly: {
      parts: formula`${baseExperience} / 30${reduction} × ${field(inputs.academy, 'Academy')}`
    },
    academyCapacity: {
      parts: formula`${academyHourly} × ${academyMultiplier}`
    },
    academyTime: {
      parts: formula`${academyMultiplier}`,
      note: 'In hours'
    },
    gems: [0, 5, 10].map((offset) => ({
      parts: formula`${goldField(inputs.level + offset, offset > 0)} / 6 × ${field(Number(Calculations.goldGemMineMultiplier(inputs.gemMine)), 'Gem Mine multiplier')}`,
      note: atMost(10e6)
    })),
    potions: ['/ 4', '/ 2', ''].map((size) => ({
      parts: formula`${priceGold} × 1.25 ${size}${priceDiscount}`,
      note: joinNotes(atMost(5e6), priceNote)
    })),
    lifePotionMushrooms: {
      parts: formula`${priceGold} × 1.25 / 3${priceDiscount}`,
      note: joinNotes(atMost(5e6), priceNote)
    },
    lifePotionGold: {
      parts: formula`${priceGold} × 1.25${priceDiscount}`,
      note: joinNotes(atMost(10e6), priceNote)
    },
    hourglass: {
      parts: formula`${priceGold} × 1.25 / 6${priceDiscount}`,
      note: joinNotes('375 000 once above 37 500', priceNote)
    },
    hourglasses: {
      parts: formula`${field(Calculations.goldHourglassCost(inputs.level, inputs.qualityRune), 'Quicksand Hourglass')} × 10`
    },
    witchPotion: {
      parts: formula`${gold} × 5 / 6`
    },
    witchScroll: {
      parts: formula`${gold} × 12.5 / 3`,
      note: atMost(10e6)
    },
    fortressReroll: {
      parts: formula`${gold} × 5 / 8`
    }
  }
}

export function getItemLevelFormula(level: number, aura: number, quality: number): Formula {
  return {
    parts: formula`( ${field(level, 'Level')} + ${field(aura, 'Aura')} ) × ( 1 + ${percent(quality, 'Item Quality')} ) + 3`
  }
}

export function getAttributeFormulas(itemLevel: number, twoHanded = false): Formula[] {
  const level = field(itemLevel, 'Item Level')
  const multiplier = itemLevel < 350 ? [] : formula` × ( 0.00145443 × ${level} + 0.8809305 )`
  const single = itemLevel < 350 ? formula` × ${String(itemLevel <= 25 ? 9 : itemLevel <= 35 ? 10 : itemLevel <= 50 ? 11 : 12)} / 9` : multiplier
  const hands = factor(twoHanded, 2, 'Two-handed')

  return [
    {
      parts: formula`${level} × 1.5${single}${hands}`
    },
    {
      parts: formula`${level} × 1.25${multiplier}${hands}`,
      note: 'Second attribute: × 0.75 instead of × 1.25'
    },
    {
      parts: formula`${level} × 1.2${multiplier}${hands}`
    },
    {
      parts: formula`${level}${multiplier}${hands}`
    }
  ]
}

export function getEquipmentFormulas(itemLevel: number, items: (typeof CLASS_ITEMS)[CharacterClass]) {
  const level = field(itemLevel, 'Item Level')

  return {
    damage: {
      parts: formula`( ${level} + 1 ) × ${field(CONFIG.fromID(items.weapon).WeaponMultiplier, 'Weapon multiplier')} × 1.5`,
      note: 'Minimum: × 0.5 instead of × 1.5'
    },
    block: {
      parts: formula`${level} × 2.5%`,
      note: `At most ${ItemGenerator.blockChance(Infinity)}%`
    },
    armor: {
      parts: formula`${level} × 15 × ${percent(CONFIG.fromID(items.armor).MaximumDamageReduction, 'Maximum damage reduction')} / 50%`
    }
  }
}

function getExpeditionGold(inputs: FormulaInputs) {
  const mount = mountField(inputs.mount)
  const thirst = formula`${field(inputs.thirst, 'Thirst')} / 25`

  if (inputs.level >= 632) return formula`50 000 000 × ${mount} × ${thirst}`

  // The game limits the gold curve with the event to 1 000 000 000
  const eventLimited = inputs.goldEvent && Calculations.gold(inputs.level) > 200e6
  const gold = eventLimited ? field(12e6, 'Highest Base gold with Gold event') : goldField(inputs.level)
  const goldEvent = factor(inputs.goldEvent && !eventLimited, 5, 'Gold event')
  const goldScroll = factor(inputs.goldScroll, 1.1, "The Grave Robber's Prayer")

  const base = formula`${gold} × 1.38${goldEvent} × ( 1 + min( 300%, ${percent(inputs.tower, 'Tower')} × 2 + ${percent(inputs.guildGold, 'Guild Gold')} ) + ${percent(inputs.goldRune, 'Gold Rune')} )${goldScroll}`

  if (inputs.level <= 557) return formula`${base} × ${mount} × ${thirst}`

  const level = field(inputs.level, 'Level')

  return formula`( min( 40 000 000, ${base} ) × ( 632 - ${level} ) + 50 000 000 × ( ${level} - 557 ) ) / 75 × ${mount} × ${thirst}`
}

function goldField(level: number, showLevel = false) {
  return field(Calculations.goldBase(level), showLevel ? `Base gold at level ${level}` : 'Base gold')
}

function mountField(mount: number) {
  return field(Number(Calculations.expeditionMountBonus(mount)), 'Mount')
}

function arenaLabel(level: number) {
  const start = [300, 250, 200, 150].find((minimum) => level >= minimum) ?? 96

  return `From level ${start}`
}

function factorValue(active: boolean, value: number) {
  return active ? value : 1
}

function factor(active: boolean, value: number, label: string) {
  return active ? formula` × ${field(value, label)}` : []
}

function field(value: number, label: string): FormulaField {
  return {
    value: value >= 999 ? formatSpacedNumber(value) : String(Math.round(value * 1000) / 1000),
    label
  }
}

function percent(value: number, label: string): FormulaField {
  return {
    value: `${Math.round(value)}%`,
    label
  }
}

function toFormula(parts: FormulaPart[]): Formula {
  return { parts }
}

function atMost(limit: number) {
  return `At most ${formatSpacedNumber(limit)}`
}

function joinNotes(...notes: string[]) {
  return notes.filter((note) => note).join('. ')
}

function formula(strings: TemplateStringsArray, ...values: (FormulaPart | FormulaPart[])[]) {
  const parts = strings.flatMap((text, index) => [text, ...(index < values.length ? [values[index]].flat() : [])])

  return parts.map((part) => (typeof part === 'string' ? part.trim() : part)).filter((part) => part !== '')
}
