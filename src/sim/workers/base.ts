import {
  type ClassConfig,
  type ClassConfigData,
  type ClassConfigKey,
  type ClassConfigTable,
  type ConfiguredState,
  type FightLog,
  type FightLogEffect,
  type ModelConfig,
  type SimulatorDamage,
  type SimulatorFlags,
  type SimulatorPlayer,
  type SimulatorPlayerInput,
  type SimulatorState,
  type SimulatorWeapon,
  type SnackBonus,
  type StateConfig
} from '~/sim/types'

let FIGHT_LOG_ENABLED = false

export class FIGHT_LOG {
  static #allLogs: FightLog[] = []

  declare static lastLog: FightLog
  declare static currentRage: number | undefined

  static logRound(attacker: SimulatorModel, target: SimulatorModel, damage: number, attackType: number, defenseType: number) {
    this.lastLog.rounds.push({
      attackerId: attacker.Player.ID || attacker.Index,
      targetId: target.Player.ID || target.Index,
      attackerState: attacker.getCurrentStateForLog(),
      targetState: target.getCurrentStateForLog(),
      attackType,
      defenseType,
      attackerHealth: attacker.Health,
      targetHealth: Math.max(0, target.Health),
      attackerEffects: attacker.getCurrentEffectsForLog(),
      targetEffects: target.getCurrentEffectsForLog(),
      // Extra fields emitted by the simulator to avoid having to re-compute these in analyzer
      attackDamage: damage,
      attackRage: this.currentRage || 1,
      // Types
      attackTypeSecondary: ATTACK_TYPES_SECONDARY.includes(attackType),
      attackTypeCritical: ATTACK_TYPES_CRITICAL.includes(attackType),
      attackTypeSpecial: ATTACK_TYPES_SPECIAL.includes(attackType)
    })
  }

  static dump() {
    return this.#allLogs
  }

  static reset() {
    this.#allLogs = []
  }

  static logInit(playerA: SimulatorModel, playerB: SimulatorModel) {
    this.lastLog = {
      fighterA: {
        ID: playerA.Player.ID || playerA.Index,
        Name: playerA.Player.Name,
        Level: playerA.Player.Level,
        TotalHealth: playerA.TotalHealth,
        Health: playerA.Health,
        Strength: { Total: playerA.Player.Strength.Total },
        Dexterity: { Total: playerA.Player.Dexterity.Total },
        Intelligence: { Total: playerA.Player.Intelligence.Total },
        Constitution: { Total: playerA.Player.Constitution.Total },
        Luck: { Total: playerA.Player.Luck.Total },
        Face: playerA.Player.Face,
        Race: playerA.Player.Race,
        Gender: playerA.Player.Gender,
        Class: playerA.Player.Class,
        Items: { Wpn1: playerA.Player.Items.Wpn1, Wpn2: playerA.Player.Items.Wpn2 }
      },
      fighterB: {
        ID: playerB.Player.ID || playerB.Index,
        Name: playerB.Player.Name,
        Level: playerB.Player.Level,
        TotalHealth: playerB.TotalHealth,
        Health: playerB.Health,
        Strength: { Total: playerB.Player.Strength.Total },
        Dexterity: { Total: playerB.Player.Dexterity.Total },
        Intelligence: { Total: playerB.Player.Intelligence.Total },
        Constitution: { Total: playerB.Player.Constitution.Total },
        Luck: { Total: playerB.Player.Luck.Total },
        Face: playerB.Player.Face,
        Race: playerB.Player.Race,
        Gender: playerB.Player.Gender,
        Class: playerB.Player.Class,
        Items: { Wpn1: playerB.Player.Items.Wpn1, Wpn2: playerB.Player.Items.Wpn2 }
      },
      rounds: []
    }

    this.#allLogs.push(this.lastLog)
  }

  static logRage(currentRage: number) {
    this.currentRage = currentRage
  }
}

// Flags
const FLAGS_DEFAULTS = {
  // Values
  Gladiator15: false,
  MaximumDamageReduction: false,
  // Reductions
  NoGladiatorReduction: false,
  NoAttributeReduction: false
}

export const FLAGS = Object.defineProperties<SimulatorFlags>(
  { ...FLAGS_DEFAULTS },
  {
    set: {
      value: function (this: Record<string, boolean>, flags?: Record<string, unknown> | null) {
        for (const [key, val] of Object.entries(flags || {})) {
          this[key] = !!val
        }
      }
    },
    log: {
      value: function (state: boolean) {
        FIGHT_LOG_ENABLED = state
      }
    }
  }
) as SimulatorFlags & {
  set(flags?: Record<string, unknown> | null): void
  log(state: boolean): void
}

export const SKIP_TYPE_DEFAULT = 0
export const SKIP_TYPE_CONTROL = 1

// Classes
export const WARRIOR = 1
export const MAGE = 2
export const SCOUT = 3
export const ASSASSIN = 4
export const BATTLEMAGE = 5
export const BERSERKER = 6
export const DEMONHUNTER = 7
export const DRUID = 8
export const BARD = 9
export const NECROMANCER = 10
export const PALADIN = 11
export const PLAGUEDOCTOR = 12
export const BLOODWEAVER = 13

// Rune values
export const RUNE_FIRE_DAMAGE = 40
export const RUNE_COLD_DAMAGE = 41
export const RUNE_LIGHTNING_DAMAGE = 42
export const RUNE_AUTO_DAMAGE = 999

// States
const STATE_DEAD = 0
const STATE_ALIVE = 1

// Attack types
export const FIGHTER_STATE_NORMAL = 0
export const FIGHTER_STATE_BLOODWEAVER_REVIVED = 1
export const FIGHTER_STATE_DRUID_HIDDEN = 10
export const FIGHTER_STATE_DRUID_RAGE = 11
export const FIGHTER_STATE_PALADIN_DEFENSIVE = 20
export const FIGHTER_STATE_PALADIN_OFFENSIVE = 21
export const FIGHTER_STATE_BERSERKER_RAGE = 30

export const ATTACK_TYPE_NORMAL = 0
export const ATTACK_TYPE_CRITICAL = 1
export const ATTACK_TYPE_CATAPULT = 2
export const ATTACK_TYPE_FIREBALL = 10
export const ATTACK_TYPE_MINION_SUMMON = 11
export const ATTACK_TYPE_MINION = 12
export const ATTACK_TYPE_SWOOP = 13
export const ATTACK_TYPE_REVIVE = 14
export const ATTACK_TYPE_MINION_CRITICAL = 15
export const ATTACK_TYPE_SWOOP_CRITICAL = 16
export const ATTACK_TYPE_TINCTURE_THROW = 17
export const ATTACK_TYPE_TINCTURE_THROW_CRITICAL = 18
export const ATTACK_TYPE_TINCTURE = 19
export const ATTACK_TYPE_TINCTURE_CRITICAL = 20
export const ATTACK_TYPE_DAGGER = 21
export const ATTACK_TYPE_DAGGER_CRITICAL = 22
export const ATTACK_TYPE_SEAL_OF_DEATH = 23
export const ATTACK_TYPE_SCYTHE = 24
export const ATTACK_TYPE_SCYTHE_CRITICAL = 25
export const ATTACK_TYPE_NORMAL_SECONDARY = 100
export const ATTACK_TYPE_CRITICAL_SECONDARY = 101

export const ATTACK_TYPES_SECONDARY: number[] = [ATTACK_TYPE_NORMAL_SECONDARY, ATTACK_TYPE_CRITICAL_SECONDARY]

export const ATTACK_TYPES_CRITICAL: number[] = [ATTACK_TYPE_CRITICAL, ATTACK_TYPE_SWOOP_CRITICAL, ATTACK_TYPE_CRITICAL_SECONDARY, ATTACK_TYPE_MINION_CRITICAL, ATTACK_TYPE_TINCTURE_THROW_CRITICAL, ATTACK_TYPE_TINCTURE_CRITICAL, ATTACK_TYPE_DAGGER_CRITICAL, ATTACK_TYPE_SCYTHE_CRITICAL]

export const ATTACK_TYPES_SPECIAL: number[] = [ATTACK_TYPE_MINION_SUMMON, ATTACK_TYPE_REVIVE, ATTACK_TYPE_SEAL_OF_DEATH]

export const ATTACK_TYPES_TINCTURE: number[] = [ATTACK_TYPE_TINCTURE_THROW, ATTACK_TYPE_TINCTURE_THROW_CRITICAL, ATTACK_TYPE_TINCTURE, ATTACK_TYPE_TINCTURE_CRITICAL]

export const ATTACK_TYPES_MINION: number[] = [ATTACK_TYPE_MINION, ATTACK_TYPE_MINION_CRITICAL]

export const ATTACK_TYPES_DAGGER: number[] = [ATTACK_TYPE_DAGGER, ATTACK_TYPE_DAGGER_CRITICAL]

export const ATTACK_TYPES_SCYTHE: number[] = [ATTACK_TYPE_SCYTHE, ATTACK_TYPE_SCYTHE_CRITICAL]

export const ATTACK_TYPES_REVIVE: number[] = [ATTACK_TYPE_REVIVE, ATTACK_TYPE_SEAL_OF_DEATH]

export const DEFENSE_TYPE_NONE = 0
export const DEFENSE_TYPE_BLOCK = 3
export const DEFENSE_TYPE_EVADE = 4
export const DEFENSE_TYPE_MAGIC = 5
export const DEFENSE_TYPE_BLOCK_HEAL = 6

export const EFFECT_TYPE_SONG = 1
export const EFFECT_TYPE_MINION = 2
export const EFFECT_TYPE_TINCTURE = 3
export const EFFECT_TYPE_BLOOD_PACT = 4

export const isSimulatorDebug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')

// Configuration
export const CONFIG = Object.defineProperties<ClassConfigData>(
  {
    General: {
      CritBase: 2,
      CritGladiatorBonus: 0.11,
      CritEnchantmentBonus: 0.05
    },
    Warrior: {
      ID: WARRIOR,

      Attribute: 'Strength',

      HealthMultiplier: 5,
      WeaponMultiplier: 2,
      DamageMultiplier: 1,
      MaximumDamageReduction: 50,
      MaximumDamageReductionMultiplier: 1,

      SkipChance: 0.25,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_BLOCK,

      UseBlockChance: true
    },
    Mage: {
      ID: MAGE,

      Attribute: 'Intelligence',

      HealthMultiplier: 2,
      WeaponMultiplier: 4.5,
      DamageMultiplier: 1,
      MaximumDamageReduction: 10,
      MaximumDamageReductionMultiplier: 1,

      BypassDamageReduction: true,
      BypassSkipChance: true,
      BypassSpecial: true,

      SkipChance: 0,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_NONE,

      PaladinDamageMultiplier: 1.5
    },
    Scout: {
      ID: SCOUT,

      Attribute: 'Dexterity',

      HealthMultiplier: 4,
      WeaponMultiplier: 2.5,
      DamageMultiplier: 1,
      MaximumDamageReduction: 25,
      MaximumDamageReductionMultiplier: 1,

      SkipChance: 0.5,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_EVADE
    },
    Assassin: {
      ID: ASSASSIN,

      Attribute: 'Dexterity',

      HealthMultiplier: 4,
      WeaponMultiplier: 2,
      DamageMultiplier: 0.625,
      MaximumDamageReduction: 25,
      MaximumDamageReductionMultiplier: 1,

      SkipChance: 0.5,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_EVADE,

      WeaponRuneSwapBug: true
    },
    Battlemage: {
      ID: BATTLEMAGE,

      Attribute: 'Strength',

      HealthMultiplier: 5,
      WeaponMultiplier: 2,
      DamageMultiplier: 1,
      MaximumDamageReduction: 10,
      MaximumDamageReductionMultiplier: 5,

      SkipChance: 0,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_NONE,

      BloodWeaverDamageMultiplier: 1.2
    },
    Berserker: {
      ID: BERSERKER,

      Attribute: 'Strength',

      HealthMultiplier: 4,
      WeaponMultiplier: 2,
      DamageMultiplier: 1.25,
      MaximumDamageReduction: 50,
      MaximumDamageReductionMultiplier: 0.5,

      SkipChance: 0.5,
      SkipLimit: 14,
      SkipType: SKIP_TYPE_CONTROL,
      SkipVariant: DEFENSE_TYPE_NONE
    },
    DemonHunter: {
      ID: DEMONHUNTER,

      Attribute: 'Dexterity',

      HealthMultiplier: 4,
      WeaponMultiplier: 2.5,
      DamageMultiplier: 1,
      MaximumDamageReduction: 50,
      MaximumDamageReductionMultiplier: 1,

      SkipChance: 0,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_NONE,

      ReviveChance: 0.44,
      ReviveChanceDecay: 0.11,
      ReviveHealth: 0.9,
      ReviveHealthMin: 0.1,
      ReviveHealthDecay: 0.1,
      ReviveDamage: 1,
      ReviveDamageMin: 0,
      ReviveDamageDecay: 0,
      ReviveMax: 999
    },
    Druid: {
      ID: DRUID,

      Attribute: 'Intelligence',

      HealthMultiplier: 5,
      WeaponMultiplier: 4.5,
      DamageMultiplier: 1 / 3,
      MaximumDamageReduction: 25,
      MaximumDamageReductionMultiplier: 1,

      SkipChance: 0.35,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_EVADE,

      DemonHunterDamageMultiplier: 1.15,
      MageDamageMultiplier: 4 / 3,

      SwoopChance: 0.15,
      SwoopChanceMin: 0,
      SwoopChanceMax: 0.5,
      SwoopChanceDecay: -0.05,
      SwoopBonus: 0.8,
      CriticalSwoopBug: true,

      Rage: {
        SkipChance: 0,
        CriticalChance: 0.75,
        CriticalChanceBonus: 0.1,
        CriticalBonus: 4
      }
    },
    Bard: {
      ID: BARD,

      Attribute: 'Intelligence',

      HealthMultiplier: 2,
      WeaponMultiplier: 4.5,
      DamageMultiplier: 1.125,
      MaximumDamageReduction: 25,
      MaximumDamageReductionMultiplier: 2,

      SkipChance: 0,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_NONE,

      EffectRounds: 4,
      EffectBaseDuration: [3, 3, 4],
      EffectBaseChance: [25, 50, 25],
      EffectValues: [0.2, 0.4, 0.6],
      CriticalSongBug: true,

      PlagueDoctorDamageBonus: 0,
      PlagueDoctorDamageMultiplier: 1.05
    },
    Necromancer: {
      ID: NECROMANCER,

      Attribute: 'Intelligence',

      HealthMultiplier: 4,
      WeaponMultiplier: 4.5,
      DamageMultiplier: 5 / 9,
      MaximumDamageReduction: 10,
      MaximumDamageReductionMultiplier: 2,

      SkipChance: 0,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_NONE,

      DemonHunterDamageBonus: 0.1,

      SummonChance: 0.5,
      SummonImmediateAttack: true,
      Summons: [
        {
          Duration: 3,
          DamageBonus: 0.25,
          SkipChance: 0,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          ReviveCount: 1, //should be 2; sfgame is bugged, for some reason the skeleton only revives once
          ReviveDuration: 1,
          ReviveChance: 0.5
        },
        {
          Duration: 2,
          DamageBonus: 1,
          SkipChance: 0,
          CriticalBonus: 0.5,
          CriticalChance: 0.6,
          CriticalChanceBonus: 0.1
        },
        {
          Duration: 4,
          DamageBonus: 0,
          SkipChance: 0.25,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          SkipVariant: DEFENSE_TYPE_BLOCK
        }
      ]
    },
    Paladin: {
      ID: PALADIN,

      Attribute: 'Strength',

      HealthMultiplier: 6,
      WeaponMultiplier: 2,
      DamageMultiplier: 0.833,

      MaximumDamageReduction: 45,
      MaximumDamageReductionMultiplier: 1,

      SkipChance: 0,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_NONE,

      MageDamageMultiplier: 1.5,
      AssassinDamageMultiplier: 1,
      DruidDamageMultiplier: 1,
      StanceInitial: 0,
      Stances: [
        {
          Name: 'NEUTRAL',
          /* Nothing, he just sad */
          DamageBonus: 0,
          DamageReductionBonus: 0,
          MaximumDamageReductionBonus: 0,
          SkipChance: 0.3,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          StanceChangeChance: 0.5,
          SkipVariant: DEFENSE_TYPE_BLOCK
        },
        {
          Name: 'DEFENSIVE',
          DamageBonus: -0.265,
          DamageReductionBonus: 0,
          MaximumDamageReductionBonus: 0,
          SkipChance: 0.5,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          StanceChangeChance: 0.5,
          HealMultiplier: 0.3,
          SkipVariant: DEFENSE_TYPE_BLOCK_HEAL
        },
        {
          Name: 'OFFENSIVE',
          DamageBonus: 0.42,
          DamageReductionBonus: 0,
          MaximumDamageReductionBonus: -25,
          SkipChance: 0.25,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          StanceChangeChance: 0.5,
          SkipVariant: DEFENSE_TYPE_BLOCK
        }
      ]
    },
    PlagueDoctor: {
      ID: PLAGUEDOCTOR,

      Attribute: 'Dexterity',

      HealthMultiplier: 4,
      WeaponMultiplier: 2,
      DamageMultiplier: 5 / 4,
      MaximumDamageReduction: 10,
      MaximumDamageReductionMultiplier: 2,

      SkipChance: 0.2,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_EVADE,

      AssassinDamageBonus: 0,
      BattlemageDamageBonus: 0,
      BattlemageDamageMultiplier: 1,
      DemonHunterDamageBonus: 0,
      DemonHunterDamageMultiplier: 1.065,
      BardDamageBonus: 0,
      BardDamageMultiplier: 1,

      TinctureChance: 0.5,
      TinctureReviveBug: true,
      TinctureThrow: {
        DamageBonus: -0.2,
        SkipChance: 0.2,
        CriticalBonus: 0,
        CriticalChance: 0.5,
        CriticalChanceBonus: 0,
        SkipVariant: DEFENSE_TYPE_EVADE
      },
      TinctureRounds: [
        {
          DamageBonus: -0.9,
          SkipChance: 0.35,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          SkipVariant: DEFENSE_TYPE_EVADE
        },
        {
          DamageBonus: -0.55,
          SkipChance: 0.5,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          SkipVariant: DEFENSE_TYPE_EVADE
        },
        {
          DamageBonus: -0.2,
          SkipChance: 0.65,
          CriticalBonus: 0,
          CriticalChance: 0.5,
          CriticalChanceBonus: 0,
          SkipVariant: DEFENSE_TYPE_EVADE
        }
      ]
    },
    BloodWeaver: {
      ID: BLOODWEAVER,

      Attribute: 'Strength',

      HealthMultiplier: 4,
      WeaponMultiplier: 2,
      DamageMultiplier: 1,
      MaximumDamageReduction: 25,
      MaximumDamageReductionMultiplier: 1,

      SkipChance: 0,
      SkipLimit: 999,
      SkipType: SKIP_TYPE_DEFAULT,
      SkipVariant: DEFENSE_TYPE_NONE,

      AssassinDamageMultiplier: 1.1,
      BerserkerDamageMultiplier: 1.1,
      MageDamageMultiplier: 1.25,

      DaggerChance: 0.3,
      DaggerSacrifice: 0.1,
      Dagger: {
        DamageBonus: -0.5,
        SkipChance: 0,
        CriticalBonus: 0,
        CriticalChance: 0.5,
        CriticalChanceBonus: 0
      },

      PactStacksMax: 3,

      SealHealth: 0.4,
      SealHealthPerStack: 0.1,

      ScytheChance: 0.5,
      Scythe: {
        DamageBonus: 1.1,
        SkipChance: 0.3,
        CriticalBonus: 0,
        CriticalChance: 0.5,
        CriticalChanceBonus: 0,
        SkipVariant: DEFENSE_TYPE_BLOCK
      },

      Revived: {
        SkipChance: 0.3,
        CriticalBonus: 0,
        CriticalChance: 0.5,
        CriticalChanceBonus: 0,
        SkipVariant: DEFENSE_TYPE_BLOCK
      }
    }
  },
  {
    set: {
      value: function (this: Record<string, unknown>, config?: Record<string, unknown> | null) {
        for (const key of Object.keys(this)) {
          this[key] = mergeDeep(this[key], (config || {})[key])
        }
      }
    },
    fromID: {
      value: function (this: ClassConfigData, index: number) {
        return Object.values(this)[index]
      }
    },
    ids: {
      value: function (this: ClassConfigTable) {
        return this.classes().map((klass) => klass.ID)
      }
    },
    enabledIds: {
      value: function (this: ClassConfigTable) {
        return this.classes()
          .filter((klass) => !klass.Disabled || isSimulatorDebug)
          .map((klass) => klass.ID)
      }
    },
    classes: {
      value: function (this: ClassConfigData) {
        return Object.values(this).filter((klassLike) => 'ID' in klassLike)
      }
    }
  }
) as ClassConfigTable

const CONFIG_DEFAULTS = structuredClone({ ...CONFIG }) as Record<string, unknown>

export function resetState() {
  FIGHT_LOG.reset()

  FIGHT_LOG_ENABLED = false

  Object.assign(FLAGS, FLAGS_DEFAULTS)

  const config = CONFIG as unknown as Record<string, unknown>

  for (const key of Object.keys(config)) {
    config[key] = structuredClone(CONFIG_DEFAULTS[key])
  }
}

// Returns true if random chance occured
export function getRandom(success: number | undefined) {
  return (success && Math.random() < success) as boolean
}

function isObject(item: unknown): item is Record<string, unknown> {
  return (item && typeof item === 'object' && !Array.isArray(item)) as boolean
}

function mergeDeep(target: unknown, source: unknown): Record<string, unknown> {
  let output = Object.assign({}, target) as Record<string, unknown>

  if (isObject(target) && isObject(source)) {
    for (const key of Object.keys(source)) {
      if (isObject(source[key])) {
        output[key] = mergeDeep(target[key] || {}, source[key])
      } else {
        Object.assign(output, { [key]: source[key] })
      }
    }
  }

  return output
}

export function clamp(value: number, min: number, max: number) {
  return value <= min ? min : value >= max ? max : value
}

// Modifiers
export const SNACKS: Record<string, SnackBonus> = {
  '1': { RuneDamageType: RUNE_FIRE_DAMAGE, RuneDamageBonus: 30 },
  '1_legendary': { RuneDamageType: RUNE_FIRE_DAMAGE, RuneDamageBonus: 50 },
  '2': { RuneDamageType: RUNE_COLD_DAMAGE, RuneDamageBonus: 30 },
  '2_legendary': { RuneDamageType: RUNE_COLD_DAMAGE, RuneDamageBonus: 50 },
  '3': { RuneDamageType: RUNE_LIGHTNING_DAMAGE, RuneDamageBonus: 30 },
  '3_legendary': { RuneDamageType: RUNE_LIGHTNING_DAMAGE, RuneDamageBonus: 50 },
  '4': { RuneResistanceFireBonus: 30, RuneResistanceColdBonus: 30 },
  '4_legendary': { RuneResistanceFireBonus: 50, RuneResistanceColdBonus: 50 },
  '5': { RuneResistanceLightningBonus: 30, RuneResistanceFireBonus: 30 },
  '5_legendary': { RuneResistanceLightningBonus: 50, RuneResistanceFireBonus: 50 },
  '6': { RuneResistanceColdBonus: 30, RuneResistanceLightningBonus: 30 },
  '6_legendary': { RuneResistanceColdBonus: 50, RuneResistanceLightningBonus: 50 },
  '7': { AttributeBonus: 0.1 },
  '7_legendary': { AttributeBonus: 0.2 },
  '8': { ConstitutionBonus: 0.1 },
  '8_legendary': { ConstitutionBonus: 0.2 },
  '9': { LuckBonus: 0.15 },
  '9_legendary': { LuckBonus: 0.3 },
  '10': { CriticalBonus: 0.35 },
  '10_legendary': { CriticalBonus: 0.5 },
  '11': { MaximumDamageReductionBonus: 10 },
  '11_legendary': { MaximumDamageReductionBonus: 20 },
  '12': { SideAttributeBonus: 0.15 },
  '12_legendary': { SideAttributeBonus: 0.3 },
  '13': {/* No fight bonus */},
  '13_legendary': {/* No fight bonus */}
}

// Fighter models
export class SimulatorModel {
  declare Index: number | null
  declare Player: SimulatorPlayer
  declare Snack: SnackBonus
  declare Data: SimulatorState
  declare DataHash: string
  declare DataCache: Record<string, SimulatorState>
  declare ConfigKey: string
  declare Config: ModelConfig
  declare AttackFirst: boolean
  declare TotalHealth: number
  declare Health: number
  declare State: SimulatorState
  declare SkipCount: number
  declare DeathTriggers: number
  declare SwoopMultiplier?: number

  static initializeFighters(fighterA: SimulatorModel, fighterB: SimulatorModel) {
    fighterA.initialize(fighterB)
    fighterB.initialize(fighterA)
  }

  static create(index: number | null, player: SimulatorPlayerInput): SimulatorModel {
    const MODELS = {
      [WARRIOR]: WarriorModel,
      [MAGE]: MageModel,
      [SCOUT]: ScoutModel,
      [ASSASSIN]: AssassinModel,
      [BATTLEMAGE]: BattlemageModel,
      [BERSERKER]: BerserkerModel,
      [DEMONHUNTER]: DemonHunterModel,
      [DRUID]: DruidModel,
      [BARD]: BardModel,
      [NECROMANCER]: NecromancerModel,
      [PALADIN]: PaladinModel,
      [PLAGUEDOCTOR]: PlagueDoctorModel,
      [BLOODWEAVER]: BloodWeaverModel
    }

    return new MODELS[player.Class](index, player)
  }

  static normalize(player: SimulatorPlayerInput) {
    return mergeDeep(
      {
        Dungeons: {
          Player: 0,
          Group: 0
        },
        Fortress: {
          Gladiator: 0
        },
        Potions: {
          Life: 0
        },
        Runes: {
          Health: 0,
          ResistanceCold: 0,
          ResistanceFire: 0,
          ResistanceLightning: 0
        },
        Items: {
          Hand: {
            HasEnchantment: false
          },
          Wpn1: {
            AttributeTypes: {
              2: 0
            },
            Attributes: {
              2: 0
            },
            DamageMax: 2,
            DamageMin: 1,
            HasEnchantment: false
          },
          Wpn2: {
            AttributeTypes: {
              2: 0
            },
            Attributes: {
              2: 0
            },
            DamageMax: 2,
            DamageMin: 1,
            HasEnchantment: false
          }
        }
      },
      player
    ) as SimulatorPlayer
  }

  constructor(index: number | null, player: SimulatorPlayerInput) {
    this.Index = index
    this.Player = SimulatorModel.normalize(player)

    // Snacks
    const snack = SNACKS[player.Snack as string] as SnackBonus | undefined

    this.Snack = { ...snack }
    this.Snack.DamageBonus = this.Player.SnackPotency

    // Caching
    this.Data = null as unknown as SimulatorState
    this.DataHash = String(Math.random())
    this.DataCache = Object.create(null) as Record<string, SimulatorState>

    // Configuration
    this.ConfigKey = this.constructor.name.slice(0, -5)
    this.Config = Object.assign(Object.create(null) as ModelConfig, CONFIG[this.ConfigKey as ClassConfigKey], CONFIG.General)

    // Random modifiers
    this.AttackFirst = this.Player.Items.Hand.HasEnchantment || false
    this.TotalHealth = this.getHealth()
  }

  getAttribute(source: SimulatorModel) {
    let attribute = this.Player[source.Config.Attribute].Total

    // Following is true if it's main attribute
    if (this.Config.Attribute === source.Config.Attribute) {
      attribute *= 1 + (this.Snack.AttributeBonus ?? 0)
    } else {
      attribute *= 1 + (this.Snack.SideAttributeBonus ?? 0)
    }

    return attribute
  }

  // Damage Reduction
  getDamageReduction(source: SimulatorModel, maximumReduction = this.Config.MaximumDamageReduction, flatBonusReduction = 0) {
    if (source.Config.BypassDamageReduction) {
      return 0
    } else if (FLAGS.MaximumDamageReduction) {
      return this.Config.MaximumDamageReductionMultiplier * maximumReduction
    } else {
      return this.Config.MaximumDamageReductionMultiplier * Math.min(maximumReduction + (this.Snack.MaximumDamageReductionBonus ?? 0), flatBonusReduction + this.Player.Armor / source.Player.Level)
    }
  }

  // Block Chance
  getSkipChance(source: SimulatorModel) {
    if (source.Config.BypassSkipChance) {
      return 0
    } else if (this.Config.UseBlockChance && typeof this.Player.BlockChance !== 'undefined') {
      return this.Player.BlockChance / 100
    } else {
      return this.Config.SkipChance
    }
  }

  // Critical Chance
  getCriticalChance(target: SimulatorModel, maximumChance = 0.5, bonusChance = 0) {
    return Math.min(maximumChance, bonusChance + (this.Player.Luck.Total * 2.5) / target.Player.Level / 100)
  }

  // Critical Multiplier
  getCriticalMultiplier(weapon: SimulatorWeapon, weapon2: SimulatorWeapon | undefined, target: SimulatorModel) {
    let multiplier = this.Config.CritBase
    if (weapon.HasEnchantment || (weapon2 && weapon2.HasEnchantment)) {
      multiplier += this.Config.CritEnchantmentBonus
    }

    let ownGladiator = this.Player.Fortress.Gladiator || 0
    let reducingGladiator = target.Player.Fortress.Gladiator || 0

    if (FLAGS.Gladiator15) {
      ownGladiator = this.Player.NoGladiator ? 0 : 15
      reducingGladiator = target.Player.NoGladiator ? 0 : 15
    }

    if (FLAGS.NoGladiatorReduction) {
      reducingGladiator = 0
    }

    multiplier += this.Config.CritGladiatorBonus * Math.max(0, ownGladiator - reducingGladiator)
    multiplier += this.Snack.CriticalBonus ?? 0

    return multiplier
  }

  // Health
  getHealth() {
    if (this.Player.Health) {
      return this.Player.Health
    } else {
      let health = this.Player.Constitution.Total
      health *= this.Config.HealthMultiplier
      health *= 1 + (this.Snack.ConstitutionBonus ?? 0)
      health *= this.Player.Level + 1

      health = Math.ceil(health * (1 + this.Player.Potions.Life / 100))
      health = Math.ceil(health * (1 + this.Player.Dungeons.Player / 100))
      health = Math.ceil(health * (1 + this.Player.Runes.Health / 100))
      health = Math.ceil(health * (typeof this.Player.HealthMultiplier === 'undefined' ? 1 : this.Player.HealthMultiplier))

      return health
    }
  }

  getWeaponMultiplier() {
    return this.Config.WeaponMultiplier
  }

  getBaseDamage(secondary = false) {
    if (this.Player.Level > 10 && !this.Player.NoBaseDamage) {
      let multiplier = 0.7
      if (this.Player.Class === ASSASSIN) {
        multiplier = secondary ? 1.25 : 0.875
      }

      const num = (multiplier * 10 * (this.Player.Level - 9) * this.getWeaponMultiplier()) / 10

      return {
        DamageMin: Math.max(1, Math.floor((num * 2) / 3) + (secondary ? 1 : 0)),
        DamageMax: Math.max(2, Math.floor((num * 4) / 3))
      }
    } else {
      return {
        DamageMin: 1,
        DamageMax: 2
      }
    }
  }

  getDamageBase(weapon: SimulatorWeapon, target: SimulatorModel) {
    // Rune resistances
    const rf = target.Player.Runes.ResistanceFire + (target.Snack.RuneResistanceFireBonus ?? 0)
    const rc = target.Player.Runes.ResistanceCold + (target.Snack.RuneResistanceColdBonus ?? 0)
    const rl = target.Player.Runes.ResistanceLightning + (target.Snack.RuneResistanceLightningBonus ?? 0)

    let rd = weapon.Attributes[2] // Rune damage
    let rr = 0 // Rune resistance
    const runeType = weapon.AttributeTypes[2] === RUNE_AUTO_DAMAGE ? RUNE_AUTO_DAMAGE : (this.Snack.RuneDamageType ?? weapon.AttributeTypes[2])

    if (runeType === RUNE_AUTO_DAMAGE) {
      rd += this.Snack.RuneDamageBonus ?? 0
      rr = Math.min(rf, rc, rl)
    } else if (runeType === RUNE_FIRE_DAMAGE) {
      rd += this.Snack.RuneDamageBonus ?? 0
      rr = rf
    } else if (runeType === RUNE_COLD_DAMAGE) {
      rd += this.Snack.RuneDamageBonus ?? 0
      rr = rc
    } else if (runeType === RUNE_LIGHTNING_DAMAGE) {
      rd += this.Snack.RuneDamageBonus ?? 0
      rr = rl
    } else {
      rd = 0
    }

    let aa = this.getAttribute(this)
    let ad = FLAGS.NoAttributeReduction ? 0 : target.getAttribute(this) / 2

    let base = (1 + this.Player.Dungeons.Group / 100) * (1 - target.getDamageReduction(this) / 100) * (1 + (1 - Math.min(75, rr) / 100) * (Math.min(60, rd) / 100))
    base *= this.getDamageMultiplier(target)
    base *= 1 + Math.max(aa / 2, aa - ad) / 10
    base *= 1 + (this.Snack.DamageBonus ?? 0) / 100

    return base
  }

  getWeaponRange(weapon: Pick<SimulatorWeapon, 'DamageMin' | 'DamageMax'>, secondary = false) {
    const baseDamage = this.getBaseDamage(secondary)

    return weapon.DamageMin >= baseDamage.DamageMin || weapon.DamageMax >= baseDamage.DamageMax ? weapon : baseDamage
  }

  // Get damage range
  getDamageRange(weapon: SimulatorWeapon, target: SimulatorModel, secondary = false): SimulatorDamage {
    const base = this.getDamageBase(weapon, target)
    const range = this.getWeaponRange(weapon, secondary)

    return {
      Base: base,
      Max: base * range.DamageMax,
      Min: base * range.DamageMin
    }
  }

  // Initialize model
  initialize(target: SimulatorModel) {
    if (this.DataCache[target.DataHash]) {
      this.State = this.Data = this.DataCache[target.DataHash]
    } else {
      this.State = this.Data = Object.create(null) as SimulatorState
      this.initializeData(target)

      this.DataCache[target.DataHash] = this.Data
    }
  }

  initializeData(target: SimulatorModel) {
    const weapon1 = this.Player.Items.Wpn1
    const weapon2 = this.Player.Items.Wpn2

    this.Data.Weapon1 = this.getDamageRange(weapon1, target)

    // Default state
    this.Data.SkipChance = this.getSkipChance(target)
    this.Data.CriticalChance = this.getCriticalChance(target)
    this.Data.CriticalMultiplier = this.getCriticalMultiplier(weapon1, weapon2, target)

    // Default multiplier for all incoming damage
    this.Data.ReceivedDamageMultiplier = 1

    // Skip variant
    this.Data.SkipVariant = this.Config.SkipVariant
  }

  resetHealth() {
    this.Health = this.TotalHealth
  }

  resetInternalState() {
    this.State = this.Data
    this.SkipCount = 0
    this.DeathTriggers = 0
  }

  // Returns type of current state of player, only for logging
  getCurrentStateForLog(): number {
    return FIGHTER_STATE_NORMAL
  }

  // Returns list of current effects on player, only for logging
  getCurrentEffectsForLog(): FightLogEffect[] {
    return []
  }

  specialState() {
    return this.State !== this.Data
  }

  // Enters special or default state if no state given
  enterState(state = this.Data) {
    this.State = state
  }

  // Attack
  attack(instance: SimulatorBase, damage: number, target: SimulatorModel, skipped: boolean | number, critical: boolean, attackType: number, attackTypeCritical: number) {
    // Apply critical multiplier to damage
    if (critical) {
      damage *= this.State.CriticalMultiplier
    }

    // Apply received damage multiplier to damage
    damage = Math.trunc(damage * target.State.ReceivedDamageMultiplier)

    if (skipped) {
      // Advance skip count
      target.SkipCount++
    } else {
      // Reset skip count
      target.SkipCount = 0
    }

    return target.applyAttack(instance, this, damage, skipped, critical, critical ? attackTypeCritical : attackType, skipped ? target.State.SkipVariant : DEFENSE_TYPE_NONE) != STATE_DEAD
  }

  // Triggers after player receives damage (blocked or evaded damage appears as 0)
  applyAttack(instance: SimulatorBase, source: SimulatorModel, damage: number, skipped: boolean | number, critical: boolean, attackType: number, defenseType: number) {
    if (!skipped) {
      // Apply damage if attack was not skipped
      this.Health -= damage
    }

    if (FIGHT_LOG_ENABLED) {
      FIGHT_LOG.logRound(source, this, skipped ? 0 : damage, attackType, defenseType)
    }

    return this.Health > 0 ? STATE_ALIVE : STATE_DEAD
  }

  // Returns extra damage multiplier, default is 1 for no extra damage
  getDamageMultiplier(target: SimulatorModel) {
    let multiplier = this.Config.DamageMultiplier

    if (typeof this.Config[`${target.ConfigKey}DamageBonus`] !== 'undefined') {
      multiplier += this.Config[`${target.ConfigKey}DamageBonus`] as number
    }

    if (typeof this.Config[`${target.ConfigKey}DamageMultiplier`] !== 'undefined') {
      multiplier *= this.Config[`${target.ConfigKey}DamageMultiplier`] as number
    }

    return multiplier
  }

  // Before anyone takes control
  before(_instance: SimulatorBase, _target: SimulatorModel) {}

  // Take control
  control(instance: SimulatorBase, target: SimulatorModel) {
    const weapon = this.State.Weapon1

    return this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min), target, target.skip(SKIP_TYPE_DEFAULT), getRandom(this.State.CriticalChance), ATTACK_TYPE_NORMAL, ATTACK_TYPE_CRITICAL)
  }

  skip(type: number) {
    if (this.Config.SkipType === type && getRandom(this.State.SkipChance) && this.SkipCount < this.Config.SkipLimit) {
      this.SkipCount++

      return true
    } else {
      return false
    }
  }

  createState(target: SimulatorModel, config: StateConfig) {
    const state: ConfiguredState = {
      Config: config,
      SkipChance: target.Config.BypassSkipChance ? 0 : config.SkipChance,
      SkipVariant: this.Config.SkipVariant,
      CriticalMultiplier: ((this.Config.CritBase + config.CriticalBonus) * this.Data.CriticalMultiplier) / this.Config.CritBase,
      CriticalChance: this.getCriticalChance(target, config.CriticalChance, config.CriticalChanceBonus),
      ReceivedDamageMultiplier: 1,
      Weapon1: this.Data.Weapon1
    }
    if (typeof config.DamageBonus !== 'undefined') {
      let classMultiplier = 1

      if (typeof this.Config[`${target.ConfigKey}DamageMultiplier`] !== 'undefined') {
        classMultiplier = this.Config[`${target.ConfigKey}DamageMultiplier`] as number
      }

      const base = this.getDamageMultiplier(target)
      const multiplier = ((base / classMultiplier + config.DamageBonus) * classMultiplier) / base

      state.Weapon1 = {
        Base: multiplier * this.Data.Weapon1.Base,
        Max: multiplier * this.Data.Weapon1.Max,
        Min: multiplier * this.Data.Weapon1.Min
      }
    }

    if (typeof config.SkipVariant !== 'undefined') {
      state.SkipVariant = config.SkipVariant
    }

    if (typeof config.DamageReductionBonus !== 'undefined' || typeof config.MaximumDamageReductionBonus !== 'undefined') {
      state.ReceivedDamageMultiplier = (1 - this.getDamageReduction(target, this.Config.MaximumDamageReduction + (config.MaximumDamageReductionBonus ?? 0), config.DamageReductionBonus ?? 0) / 100) / (1 - this.getDamageReduction(target) / 100)
    }

    return state
  }
}

class WarriorModel extends SimulatorModel {}

class MageModel extends SimulatorModel {}

class ScoutModel extends SimulatorModel {}

class AssassinModel extends SimulatorModel {
  declare State: SimulatorState & { Weapon2: SimulatorDamage }

  initializeData(target: SimulatorModel) {
    super.initializeData(target)

    this.Data.Weapon2 = this.getDamageRange(this.Player.Items.Wpn2, target, true)
  }

  getWeaponRange(weapon: Pick<SimulatorWeapon, 'DamageMin' | 'DamageMax'>, secondary = false) {
    const range = secondary && weapon.DamageMax > 0 ? weapon : super.getWeaponRange(weapon, secondary)
    const multiplier = this.Config.DamageMultiplier

    return {
      DamageMin: Math.floor(range.DamageMin * multiplier) / multiplier,
      DamageMax: Math.floor(range.DamageMax * multiplier) / multiplier
    }
  }

  getDamageRange(weapon: SimulatorWeapon, target: SimulatorModel, secondary = false) {
    if (this.Config.WeaponRuneSwapBug) {
      const runeWeapon = secondary ? this.Player.Items.Wpn1 : this.Player.Items.Wpn2

      return super.getDamageRange(
        {
          ...weapon,
          AttributeTypes: runeWeapon.AttributeTypes,
          Attributes: runeWeapon.Attributes
        },
        target,
        secondary
      )
    } else {
      return super.getDamageRange(weapon, target, secondary)
    }
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    const weapon1 = this.State.Weapon1

    if (this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon1.Max - weapon1.Min) + weapon1.Min), target, getRandom(target.State.SkipChance) && target.Config.SkipType === SKIP_TYPE_DEFAULT, getRandom(this.State.CriticalChance), ATTACK_TYPE_NORMAL, ATTACK_TYPE_CRITICAL)) {
      const weapon2 = this.State.Weapon2

      return this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon2.Max - weapon2.Min) + weapon2.Min), target, getRandom(target.State.SkipChance) && target.Config.SkipType === SKIP_TYPE_DEFAULT, getRandom(this.State.CriticalChance), ATTACK_TYPE_NORMAL_SECONDARY, ATTACK_TYPE_CRITICAL_SECONDARY)
    } else {
      return false
    }
  }
}

class BattlemageModel extends SimulatorModel {
  getFireballDamage(target: SimulatorModel) {
    if (target.Config.BypassSpecial) {
      return 0
    } else {
      const multiplier = 0.05 * target.Config.HealthMultiplier

      return Math.min(Math.ceil(target.TotalHealth / 3), Math.ceil(this.TotalHealth * multiplier))
    }
  }

  before(instance: SimulatorBase, target: SimulatorModel) {
    instance.getRage()

    const damage = this.getFireballDamage(target)

    target.applyAttack(instance, this, damage, false, false, ATTACK_TYPE_FIREBALL, damage === 0 ? DEFENSE_TYPE_MAGIC : DEFENSE_TYPE_NONE)
  }
}

class BerserkerModel extends SimulatorModel {
  getCurrentStateForLog() {
    return this.SkipCount > 0 ? FIGHTER_STATE_BERSERKER_RAGE : FIGHTER_STATE_NORMAL
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    const weapon = this.State.Weapon1

    return this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min), target, getRandom(target.State.SkipChance) && target.Config.SkipType === SKIP_TYPE_DEFAULT, getRandom(this.State.CriticalChance), ATTACK_TYPE_NORMAL, ATTACK_TYPE_CRITICAL)
  }
}

class DemonHunterModel extends SimulatorModel {
  declare Config: ModelConfig & Required<Pick<ClassConfig, 'ReviveChance' | 'ReviveChanceDecay' | 'ReviveHealth' | 'ReviveHealthMin' | 'ReviveHealthDecay' | 'ReviveDamage' | 'ReviveDamageMin' | 'ReviveDamageDecay' | 'ReviveMax'>>

  applyAttack(instance: SimulatorBase, source: SimulatorModel, damage: number, skipped: boolean | number, critical: boolean, attackType: number, defenseType: number) {
    const state = super.applyAttack(instance, source, damage, skipped, critical, attackType, defenseType)

    if (state == STATE_DEAD) {
      const reviveChance = this.Config.ReviveChance - this.Config.ReviveChanceDecay * this.DeathTriggers

      if (!source.Config.BypassSpecial && this.DeathTriggers < this.Config.ReviveMax && getRandom(reviveChance)) {
        this.Health = this.TotalHealth * Math.max(this.Config.ReviveHealthMin, this.Config.ReviveHealth - this.DeathTriggers * this.Config.ReviveHealthDecay)
        this.DeathTriggers += 1

        instance.getRage()

        if (FIGHT_LOG_ENABLED) {
          FIGHT_LOG.logRound(this, this, 0, ATTACK_TYPE_REVIVE, DEFENSE_TYPE_NONE)
        }

        return STATE_ALIVE
      }
    }

    return state
  }

  attack(instance: SimulatorBase, damage: number, target: SimulatorModel, skipped: boolean | number, critical: boolean, attackType: number, attackTypeCritical: number) {
    const multiplier = Math.max(this.Config.ReviveDamageMin, this.Config.ReviveDamage - this.DeathTriggers * this.Config.ReviveDamageDecay)

    return super.attack(instance, damage * multiplier, target, skipped, critical, attackType, attackTypeCritical)
  }
}

class DruidModel extends SimulatorModel {
  declare Config: ModelConfig & Required<Pick<ClassConfig, 'SwoopChance' | 'SwoopChanceMin' | 'SwoopChanceMax' | 'SwoopChanceDecay' | 'SwoopBonus' | 'CriticalSwoopBug' | 'Rage'>>
  declare Data: SimulatorState & { RageState: SimulatorState }
  declare SwoopMultiplier: number
  declare SwoopChance: number
  declare RequestState: boolean

  constructor(i: number | null, p: SimulatorPlayerInput) {
    super(i, p)

    this.SwoopMultiplier = (this.Config.DamageMultiplier + this.Config.SwoopBonus) / this.Config.DamageMultiplier
  }

  resetInternalState() {
    super.resetInternalState()

    this.SwoopChance = this.Config.SwoopChance
    this.RequestState = false
  }

  initializeData(target: SimulatorModel) {
    super.initializeData(target)

    this.Data.RageState = this.createState(target, this.Config.Rage)
  }

  getCurrentStateForLog() {
    return this.specialState() ? FIGHTER_STATE_DRUID_RAGE : FIGHTER_STATE_DRUID_HIDDEN
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    if (this.RequestState) {
      this.RequestState = false

      this.enterState(this.Data.RageState)
    } else if (this.specialState()) {
      // Reset state if druid was enraged
      this.enterState()
    }

    if (target.Config.BypassSpecial) {
      // Experience sadness
    } else if (!this.attackSwoop(instance, target)) {
      // Avoid extra attack if swoop kills the target
      return false
    }

    return super.control(instance, target)
  }

  attackSwoop(instance: SimulatorBase, target: SimulatorModel) {
    if (this.Health <= 0) {
      // Do not swoop if not alive (is the alive check actually necessary?)
      return false
    } else if (!this.specialState() && this.SwoopChance > 0 && getRandom(this.SwoopChance)) {
      this.SwoopChance = clamp(this.SwoopChance - this.Config.SwoopChanceDecay, this.Config.SwoopChanceMin, this.Config.SwoopChanceMax)

      const weapon = this.State.Weapon1

      const damage = instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min)

      const wasSkipped = target.skip(SKIP_TYPE_DEFAULT)
      const wasCritical = getRandom(this.State.CriticalChance)

      const multiplier = wasCritical && this.Config.CriticalSwoopBug ? (this.State.CriticalMultiplier + this.SwoopMultiplier - 1) / this.State.CriticalMultiplier : this.SwoopMultiplier

      return this.attack(instance, damage * multiplier, target, wasSkipped, wasCritical, ATTACK_TYPE_SWOOP, ATTACK_TYPE_SWOOP_CRITICAL)
    } else {
      return true
    }
  }

  applyAttack(instance: SimulatorBase, source: SimulatorModel, damage: number, skipped: boolean | number, critical: boolean, attackType: number, defenseType: number) {
    if (skipped && !this.specialState()) {
      this.RequestState = true
    }

    return super.applyAttack(instance, source, damage, skipped, critical, attackType, defenseType)
  }
}

class BardModel extends SimulatorModel {
  declare Config: ModelConfig & Required<Pick<ClassConfig, 'EffectRounds' | 'EffectBaseDuration' | 'EffectBaseChance' | 'EffectValues' | 'CriticalSongBug'>>
  declare Data: SimulatorState & { Songs: SimulatorState[] }
  declare Bracket0: number
  declare Bracket1: number
  declare Bracket2: number
  declare EffectCurrent: number
  declare EffectReset: number
  declare EffectCounter: number
  declare EffectRound: number
  declare EffectLevel: number

  constructor(i: number | null, p: SimulatorPlayerInput) {
    super(i, p)

    // Brackets
    this.Bracket0 = this.Config.EffectBaseChance[0]
    this.Bracket1 = this.Bracket0 + this.Config.EffectBaseChance[1]
    this.Bracket2 = this.Bracket1 + this.Config.EffectBaseChance[2]
  }

  resetInternalState() {
    super.resetInternalState()

    this.EffectCurrent = 0
    // How many notes were casted
    this.EffectReset = 0
    // How many notes were consumed
    this.EffectCounter = this.Config.EffectRounds
    // How many rounds passed since cast
    this.EffectRound = this.Config.EffectRounds
  }

  initializeData(target: SimulatorModel) {
    super.initializeData(target)

    this.Data.Songs = this.Config.EffectValues.map((effectValue) => {
      const multiplier = 1 + effectValue

      return {
        SkipChance: this.Data.SkipChance,
        CriticalMultiplier: this.Config.CriticalSongBug ? (this.Data.CriticalMultiplier + multiplier) / multiplier : this.Data.CriticalMultiplier,
        CriticalChance: this.Data.CriticalChance,
        ReceivedDamageMultiplier: 1,
        SkipVariant: this.Config.SkipVariant,
        Weapon1: {
          Base: multiplier * this.Data.Weapon1.Base,
          Max: multiplier * this.Data.Weapon1.Max,
          Min: multiplier * this.Data.Weapon1.Min
        }
      }
    })
  }

  getCurrentEffectsForLog() {
    if (this.specialState()) {
      return [
        {
          type: EFFECT_TYPE_SONG,
          duration: this.EffectReset - this.EffectCounter,
          tier: this.EffectLevel
        }
      ]
    } else {
      return []
    }
  }

  rollEffect() {
    const roll = Math.random() * this.Bracket2
    const level = roll <= this.Bracket0 ? 0 : roll <= this.Bracket1 ? 1 : 2

    this.EffectLevel = level + 1
    this.EffectReset = this.Config.EffectBaseDuration[level]
    this.EffectCounter = 0
    this.EffectRound = 0

    this.enterState(this.Data.Songs[level])
  }

  consumeMultiplier(_target: SimulatorModel) {
    this.EffectCounter += 1

    if (this.EffectCounter >= this.EffectReset) {
      this.enterState()
    }
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    if (!target.Config.BypassSpecial) {
      this.EffectRound += 1

      if (this.EffectRound >= this.Config.EffectRounds) {
        this.rollEffect()
      }
    }

    return super.control(instance, target)
  }

  attack(instance: SimulatorBase, damage: number, target: SimulatorModel, skipped: boolean | number, critical: boolean, attackType: number, attackTypeCritical: number) {
    const state = super.attack(instance, damage, target, skipped, critical, attackType, attackTypeCritical)

    if (this.specialState()) {
      this.consumeMultiplier(target)
    }

    return state
  }
}

class PaladinModel extends SimulatorModel {
  declare Config: ModelConfig & Required<Pick<ClassConfig, 'StanceInitial' | 'Stances'>>
  declare Data: SimulatorState & { Stances: SimulatorState[] }
  declare StanceIndex: number

  initializeData(target: SimulatorModel) {
    super.initializeData(target)

    this.Data.Stances = this.Config.Stances.map((stance) => {
      const data = this.createState(target, stance)

      data.StanceChangeChance = stance.StanceChangeChance

      return data
    })
  }

  resetInternalState() {
    super.resetInternalState()

    this.StanceIndex = this.Config.StanceInitial

    this.enterState(this.Data.Stances[this.StanceIndex])
  }

  getCurrentStateForLog() {
    if (this.StanceIndex === 1) {
      return FIGHTER_STATE_PALADIN_DEFENSIVE
    } else if (this.StanceIndex === 2) {
      return FIGHTER_STATE_PALADIN_OFFENSIVE
    } else {
      return FIGHTER_STATE_NORMAL
    }
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    if (!target.Config.BypassSpecial && getRandom(this.State.StanceChangeChance)) {
      this.StanceIndex++
      if (this.StanceIndex >= this.Config.Stances.length) {
        this.StanceIndex = 0
      }

      this.enterState(this.Data.Stances[this.StanceIndex])
    }

    return super.control(instance, target)
  }

  applyAttack(instance: SimulatorBase, source: SimulatorModel, damage: number, skipped: boolean | number, critical: boolean, attackType: number, defenseType: number) {
    if (skipped && this.StanceIndex === 1) {
      const maximumHeal = Math.max(0, this.TotalHealth - this.Health)

      // Set damage to negative
      damage = -Math.min(maximumHeal, Math.max(0, damage) * (this.Config.Stances[1].HealMultiplier as number))
      // 'Unskip' damage
      skipped = false
    }

    return super.applyAttack(instance, source, damage, skipped, critical, attackType, defenseType)
  }
}

class NecromancerModel extends SimulatorModel {
  declare Config: ModelConfig & Required<Pick<ClassConfig, 'SummonChance' | 'SummonImmediateAttack' | 'Summons'>>
  declare Data: SimulatorState & { Minions: ConfiguredState[] }
  declare Minion: ConfiguredState | null
  declare MinionType: number
  declare MinionDuration: number
  declare MinionRevives: number

  initializeData(target: SimulatorModel) {
    super.initializeData(target)

    this.Data.Minions = this.Config.Summons.map((summon) => this.createState(target, summon))
  }

  resetInternalState() {
    super.resetInternalState()

    this.Minion = null
  }

  getCurrentEffectsForLog() {
    if (this.Minion) {
      return [
        {
          type: EFFECT_TYPE_MINION,
          duration: this.MinionDuration,
          tier: this.MinionType
        }
      ]
    } else {
      return []
    }
  }

  summonMinion(target: SimulatorModel) {
    const type = Math.trunc(Math.random() * 3)
    const minion = this.Data.Minions[type]

    this.Minion = minion
    this.MinionType = type + 1
    this.MinionDuration = minion.Config.Duration as number
    this.MinionRevives = minion.Config.ReviveCount as number

    if (FIGHT_LOG_ENABLED) {
      FIGHT_LOG.logRound(this, target, 0, ATTACK_TYPE_MINION_SUMMON, DEFENSE_TYPE_NONE)
    }
  }

  expireMinion() {
    this.MinionDuration--

    // Remove minion if expired
    if (this.MinionDuration <= 0) {
      // Check if minion can be revived
      if (getRandom(this.Minion!.Config.ReviveChance) && this.MinionRevives > 0) {
        //sftools had a bug here, it never checked for the revive chance, only if revives are left
        this.MinionDuration = this.Minion!.Config.ReviveDuration as number
        this.MinionRevives--
      } else {
        // Remove minion and leave state
        this.Minion = null

        this.enterState()
      }
    }
  }

  attackMinion(instance: SimulatorBase, target: SimulatorModel) {
    const weapon = this.State.Weapon1

    return this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min), target, target.skip(SKIP_TYPE_DEFAULT), getRandom(this.State.CriticalChance), ATTACK_TYPE_MINION, ATTACK_TYPE_MINION_CRITICAL)
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    if (target.Config.BypassSpecial) {
      // Necromancer cannot summon against mages
      return super.control(instance, target)
    } else if (this.Minion) {
      // Take control as player
      this.enterState()

      if (super.control(instance, target)) {
        // Take control as minion
        this.enterState(this.Minion)

        const state = this.attackMinion(instance, target)

        this.expireMinion()

        return state
      } else {
        return false
      }
    } else if (getRandom(this.Config.SummonChance)) {
      // Increment range to 'waste' a turn
      instance.getRage()

      this.summonMinion(target)

      // Enter summon state
      this.enterState(this.Minion!)

      if (this.Config.SummonImmediateAttack) {
        // Attack as minion
        const state = this.attackMinion(instance, target)

        this.expireMinion()

        return state
      } else {
        return true
      }
    } else {
      // Attack as usual
      return super.control(instance, target)
    }
  }
}

class PlagueDoctorModel extends SimulatorModel {
  declare Config: ModelConfig & Required<Pick<ClassConfig, 'TinctureChance' | 'TinctureReviveBug' | 'TinctureThrow' | 'TinctureRounds'>>
  declare Data: SimulatorState & { TinctureThrowState: SimulatorState; TinctureRounds: SimulatorState[] }
  declare Tincture: SimulatorState | null
  declare TinctureDuration: number

  initializeData(target: SimulatorModel) {
    super.initializeData(target)
    this.Data.TinctureThrowState = this.createState(target, this.Config.TinctureThrow)
    this.Data.TinctureRounds = this.Config.TinctureRounds.map((t) => this.createState(target, t))
  }

  resetInternalState() {
    super.resetInternalState()

    this.Tincture = null
    this.TinctureDuration = 0
  }

  getCurrentEffectsForLog() {
    if (this.Tincture) {
      return [
        {
          type: EFFECT_TYPE_TINCTURE,
          duration: this.TinctureDuration,
          tier: 1
        }
      ]
    } else {
      return []
    }
  }

  expireTincture() {
    this.TinctureDuration--

    // Remove tincture effect if expired
    if (this.TinctureDuration <= 0) {
      this.Tincture = null
      this.enterState()
    } else {
      // Enter state after round expiration to get the evade chance
      this.Tincture = this.Data.TinctureRounds[this.TinctureDuration - 1] || null
      this.enterState(this.Tincture)
    }
  }

  procTincturePoison(instance: SimulatorBase, target: SimulatorModel) {
    this.enterState(this.Tincture!)

    const weapon = this.State.Weapon1

    return this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min), target, 0, getRandom(this.State.CriticalChance), ATTACK_TYPE_TINCTURE, ATTACK_TYPE_TINCTURE_CRITICAL)
  }

  throwTincture(instance: SimulatorBase, target: SimulatorModel) {
    this.enterState(this.Data.TinctureThrowState)

    const weapon = this.State.Weapon1
    const skipped = target.skip(SKIP_TYPE_DEFAULT)

    if (!skipped) {
      this.TinctureDuration = 3
      this.Tincture = this.Data.TinctureRounds[this.TinctureDuration - 1]
    }

    const state = this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min), target, skipped, getRandom(this.State.CriticalChance), ATTACK_TYPE_TINCTURE_THROW, ATTACK_TYPE_TINCTURE_THROW_CRITICAL)

    if (this.Tincture) {
      this.enterState(this.Tincture)
    }

    return state
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    if (target.Config.BypassSpecial) {
      // PD cannot throw against mages
      return super.control(instance, target)
    } else if (this.Tincture) {
      const deathTriggers = target.DeathTriggers

      if (!this.procTincturePoison(instance, target)) return false

      // Take control as player
      if (!this.Config.TinctureReviveBug || target.DeathTriggers === deathTriggers) {
        this.enterState()
      }

      const state = super.control(instance, target)

      this.expireTincture()

      return state
    } else if (getRandom(this.Config.TinctureChance)) {
      return this.throwTincture(instance, target)
    } else {
      // Attack as usual
      return super.control(instance, target)
    }
  }
}

class BloodWeaverModel extends SimulatorModel {
  declare Config: ModelConfig & Required<Pick<ClassConfig, 'DaggerChance' | 'DaggerSacrifice' | 'Dagger' | 'PactStacksMax' | 'SealHealth' | 'SealHealthPerStack' | 'ScytheChance' | 'Scythe' | 'Revived'>>
  declare Data: SimulatorState & { DaggerState: SimulatorState; ScytheState: SimulatorState; RevivedState: SimulatorState }
  declare PactStacks: number

  initializeData(target: SimulatorModel) {
    super.initializeData(target)

    this.Data.DaggerState = this.createState(target, this.Config.Dagger)
    this.Data.ScytheState = this.createState(target, this.Config.Scythe)
    this.Data.RevivedState = this.createState(target, this.Config.Revived)
  }

  resetInternalState() {
    super.resetInternalState()

    this.PactStacks = 0
  }

  getCurrentStateForLog() {
    return this.DeathTriggers > 0 ? FIGHTER_STATE_BLOODWEAVER_REVIVED : FIGHTER_STATE_NORMAL
  }

  getCurrentEffectsForLog() {
    if (this.PactStacks > 0) {
      return [
        {
          type: EFFECT_TYPE_BLOOD_PACT,
          duration: -1,
          tier: this.PactStacks
        }
      ]
    } else {
      return []
    }
  }

  attackDagger(instance: SimulatorBase, target: SimulatorModel) {
    this.Health = Math.trunc(this.Health * (1 - this.Config.DaggerSacrifice))

    // Blood Pact is applied even if the dagger is blocked or evaded
    this.PactStacks = Math.min(this.Config.PactStacksMax, this.PactStacks + 1)

    this.enterState(this.Data.DaggerState)

    const weapon = this.State.Weapon1
    const state = this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min), target, target.skip(SKIP_TYPE_DEFAULT), getRandom(this.State.CriticalChance), ATTACK_TYPE_DAGGER, ATTACK_TYPE_DAGGER_CRITICAL)

    this.enterState()

    return state
  }

  attackScythe(instance: SimulatorBase, target: SimulatorModel) {
    this.enterState(this.Data.ScytheState)

    const weapon = this.State.Weapon1
    const state = this.attack(instance, instance.getRage() * (Math.random() * (1 + weapon.Max - weapon.Min) + weapon.Min), target, target.skip(SKIP_TYPE_DEFAULT), getRandom(this.State.CriticalChance), ATTACK_TYPE_SCYTHE, ATTACK_TYPE_SCYTHE_CRITICAL)

    this.enterState(this.Data.RevivedState)

    return state
  }

  control(instance: SimulatorBase, target: SimulatorModel) {
    if (target.Config.BypassSpecial) {
      return super.control(instance, target)
    } else if (this.DeathTriggers > 0) {
      return getRandom(this.Config.ScytheChance) ? this.attackScythe(instance, target) : super.control(instance, target)
    } else if (!super.control(instance, target)) {
      return false
    } else if (getRandom(this.Config.DaggerChance)) {
      return this.attackDagger(instance, target)
    } else {
      return true
    }
  }

  applyAttack(instance: SimulatorBase, source: SimulatorModel, damage: number, skipped: boolean | number, critical: boolean, attackType: number, defenseType: number) {
    const state = super.applyAttack(instance, source, damage, skipped, critical, attackType, defenseType)

    if (state == STATE_DEAD && this.DeathTriggers === 0 && !source.Config.BypassSpecial) {
      this.Health = Math.ceil(this.TotalHealth * (this.Config.SealHealth + this.Config.SealHealthPerStack * this.PactStacks))
      this.PactStacks = 0
      this.DeathTriggers += 1

      this.enterState(this.Data.RevivedState)

      instance.getRage()

      if (FIGHT_LOG_ENABLED) {
        FIGHT_LOG.logRound(this, this, 0, ATTACK_TYPE_SEAL_OF_DEATH, DEFENSE_TYPE_NONE)
      }

      return STATE_ALIVE
    }

    return state
  }
}

// Shared class between all simulators in order to make updates simple
export class SimulatorBase {
  declare a: SimulatorModel
  declare b: SimulatorModel
  declare turn: number

  getRage() {
    const rage = 1 + this.turn++ / 6

    if (FIGHT_LOG_ENABLED) {
      FIGHT_LOG.logRage(rage)
    }

    return rage
  }

  fight() {
    this.a.resetInternalState()
    this.b.resetInternalState()

    this.turn = 0

    if (FIGHT_LOG_ENABLED) {
      FIGHT_LOG.logInit(this.a, this.b)
    }

    // Shuffle
    if (this.a.AttackFirst == this.b.AttackFirst ? getRandom(0.5) : this.b.AttackFirst) {
      const swap = this.a
      this.a = this.b
      this.b = swap
    }

    this.a.before(this, this.b)
    this.b.before(this, this.a)

    while (this.a.Health > 0 && this.b.Health > 0) {
      if (this.b.skip(SKIP_TYPE_CONTROL)) {
        this.getRage()
      } else {
        this.a.control(this, this.b)
      }

      // Swap
      const swap = this.a
      this.a = this.b
      this.b = swap
    }

    // Winner
    return (this.a.Health > 0 ? this.a.Index : this.b.Index) == 0
  }
}
