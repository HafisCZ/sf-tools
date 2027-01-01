import { type Engine, loadEngine } from '~/sim/engine/engine'
import { runPlayers } from '~/sim/engine/players'
import { runLegacyPlayers } from '~/sim/legacy/players'
import { type FightLog } from '~/sim/types'
import { CONFIG, FLAGS, MAGE, resetState, SimulatorModel } from './base'

export type SimulatorPet = {
  Name?: string
  Type: number
  // Within its habitat, 0 to 19
  Pet: number
  Boss: number
  Level: number
  Pack: number
  At100: number
  At150: number
  At200: number
  Gladiator: number
}

export type PetsMessage = {
  config?: Record<string, unknown> | null
  players: [SimulatorPet, SimulatorPet]
  iterations: number
  log?: boolean
  legacy?: boolean
}

export type PetFightResponse = {
  score: number
  logs: FightLog[]
}

type PetSimulatorModel = SimulatorModel & { hasAdvantage(target: SimulatorModel): boolean }

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.addEventListener('message', function ({ data }: MessageEvent<PetsMessage>) {
    void respond(data)
  })
}

async function respond({ config, players, iterations, log, legacy }: PetsMessage) {
  const engine = legacy ? null : await loadEngine()

  resetState()

  CONFIG.set(config)

  FLAGS.set({
    NoGladiatorReduction: true
  })

  const attacker = PetModel.getModel(players[0], 0)
  const defender = PetModel.getModel(players[1], 1)

  self.postMessage(runPets(engine, attacker, defender, { iterations, log: !!log }) satisfies PetFightResponse)
}

export function runPets(engine: Engine | null, attacker: SimulatorModel, defender: SimulatorModel, options: { iterations: number; log: boolean }) {
  SimulatorModel.initializeFighters(attacker, defender)

  if ((attacker.Player.Class == MAGE || defender.Player.Class == MAGE) && !fightPossible(attacker, defender) && !fightPossible(attacker, defender, true)) {
    return {
      score: 0,
      logs: []
    }
  }

  return engine ? runPlayers(engine, attacker, defender, options) : runLegacyPlayers(attacker, defender, options)
}

// Checks whether the fight is even possible or not for mage vs x class. Thanks to burningcherry for the idea & code example.
function fightPossible(source: SimulatorModel, target: SimulatorModel, enemyStarts = false) {
  const a = enemyStarts ? target : source
  const b = enemyStarts ? source : target

  a.resetHealth()
  b.resetHealth()

  let turn = 0

  while (a.Health > 0 && b.Health > 0) {
    let rage = 1 + turn++ / 6

    b.Health -= rage * a.Data.Weapon1.Min * (enemyStarts ? 1 : a.Data.CriticalMultiplier)
    if (b.Health <= 0) {
      return !enemyStarts
    }

    rage = 1 + turn++ / 6
    a.Health -= rage * b.Data.Weapon1.Min * (enemyStarts ? b.Data.CriticalMultiplier : 1)
    if (a.Health <= 0) {
      return enemyStarts
    }
  }
}

const HABITAT_SHADOW = 0
const HABITAT_LIGHT = 1
const HABITAT_EARTH = 2
const HABITAT_FIRE = 3
const HABITAT_WATER = 4

;(SimulatorModel.prototype as PetSimulatorModel).hasAdvantage = function (this: SimulatorModel, target: SimulatorModel) {
  if (this.Player.Boss || target.Player.Boss) {
    return false
  } else {
    switch (this.Player.Type) {
      case HABITAT_SHADOW:
        return target.Player.Type == HABITAT_WATER
      case HABITAT_LIGHT:
        return target.Player.Type == HABITAT_SHADOW
      case HABITAT_EARTH:
        return target.Player.Type == HABITAT_LIGHT
      case HABITAT_FIRE:
        return target.Player.Type == HABITAT_EARTH
      case HABITAT_WATER:
        return target.Player.Type == HABITAT_FIRE
      default:
        return false
    }
  }
}

SimulatorModel.prototype.getDamageMultiplier = function (this: PetSimulatorModel, target: SimulatorModel) {
  const multiplier = this.Config.DamageMultiplier

  if (this.hasAdvantage(target)) {
    return multiplier * 1.25
  } else {
    return multiplier
  }
}

const PET_CLASS_MAP = [
  [2, 0, 0, 1, 1, 1, 2, 2, 2, 0, 1, 1, 2, 2, 0, 0, 1, 0, 0, 2],
  [0, 0, 1, 1, 2, 2, 1, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 0, 1, 2],
  [0, 0, 2, 2, 0, 2, 1, 1, 0, 0, 2, 0, 2, 2, 1, 1, 1, 0, 0, 0],
  [2, 2, 0, 1, 1, 2, 2, 1, 0, 1, 1, 2, 2, 2, 2, 2, 1, 0, 1, 0],
  [1, 0, 0, 0, 0, 2, 0, 2, 2, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 2]
]

const PET_FACTOR_MAP = [10, 11, 12, 13, 14, 16, 18, 20, 25, 30, 35, 40, 50, 60, 70, 80, 100, 130, 160, 160]

const PET_FACTOR_MAP_LUCK = [7.5, 8.5, 9.0, 9.5, 10.5, 12.0, 13.5, 15.0, 19.0, 22.5, 26.0, 30.0, 37.5, 45.0, 52.5, 60.0, 75, 97.5, 120, 120]

const PET_HABITAT_MAP = [1, 3, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70, 75]

export class PetModel {
  static getClass(type: number, pet: number) {
    return (PET_CLASS_MAP[type][pet] + 1) as CharacterClass
  }

  static _normalize(boss: boolean, name: string | undefined, type: number, pet: number, level: number, bonus: number, gladiator: number) {
    const klass = PetModel.getClass(type, pet)
    const multiplier = (level + 1) * (1 + bonus / 100)

    const main = Math.trunc(PET_FACTOR_MAP[pet] * multiplier)
    const luck = Math.trunc(PET_FACTOR_MAP_LUCK[pet] * multiplier)

    const config = CONFIG.fromID(klass)
    const damage = Math.trunc((level + 1) * config.WeaponMultiplier)

    const getAttribute = (type: MainAttribute) => {
      return type === config.Attribute ? main : Math.trunc(main / 2)
    }

    return {
      Name: name,
      Boss: boss,
      Type: type,
      Pet: pet,
      Class: klass,
      Level: level,
      Armor: level * config.MaximumDamageReduction,
      Strength: {
        Total: getAttribute('Strength')
      },
      Dexterity: {
        Total: getAttribute('Dexterity')
      },
      Intelligence: {
        Total: getAttribute('Intelligence')
      },
      Constitution: {
        Total: main
      },
      Luck: {
        Total: luck
      },
      Fortress: {
        Gladiator: gladiator
      },
      Items: {
        Wpn1: {
          DamageMin: damage,
          DamageMax: damage
        }
      },
      NoBaseDamage: true
    }
  }

  static getBonus(pack: number, at100: number, at150: number, at200: number) {
    return 5 * Math.trunc(pack + at200 + at150 * 0.75 + at100 * 0.5)
  }

  static getPlayer(obj: SimulatorPet) {
    if (obj.Boss) {
      const level = PET_HABITAT_MAP[obj.Pet]
      const bonus = 5 + 5 * obj.Pet

      return PetModel._normalize(true, obj.Name, obj.Type, obj.Pet, level, bonus, 0)
    } else {
      const bonus = PetModel.getBonus(obj.Pack, obj.At100, obj.At150, obj.At200)

      return PetModel._normalize(false, obj.Name, obj.Type, obj.Pet, obj.Level, bonus, obj.Gladiator)
    }
  }

  static getModel(obj: SimulatorPet, index = 0) {
    return SimulatorModel.create(index, PetModel.getPlayer(obj))
  }
}
