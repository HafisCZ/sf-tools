import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { type Engine, loadEngine } from '~/sim/engine/engine'
import { FLAGS, resetState } from '~/sim/workers/base'
import { PetModel, runPets, type SimulatorPet } from '~/sim/workers/pets'
import { FIGHT_SEED, getClassName, mockRandom, restoreRandom, seed, SETUP_SEED } from './parity'

const engine = await loadEngine()

const ITERATIONS = 1000
const LOGGED_ITERATIONS = 20

const SHADOW = 0
const EARTH = 2
const FIRE = 3

function createPet(type: number, pet: number, level: number): SimulatorPet {
  return {
    Type: type,
    Pet: pet,
    Boss: 0,
    Level: level,
    Pack: 11,
    At100: 1,
    At150: 0,
    At200: 0,
    Gladiator: 12
  }
}

function createHabitat(type: number, pet: number): SimulatorPet {
  return {
    ...createPet(type, pet, 0),
    Boss: 1
  }
}

function run(engine: Engine | null, a: SimulatorPet, b: SimulatorPet, iterations: number, log: boolean) {
  resetState()

  FLAGS.set({
    NoGladiatorReduction: true
  })

  seed(SETUP_SEED)

  const attacker = PetModel.getModel(a, 0)
  const defender = PetModel.getModel(b, 1)

  seed(FIGHT_SEED)

  return runPets(engine, attacker, defender, { iterations, log })
}

function expectParity(a: SimulatorPet, b: SimulatorPet) {
  const result = run(null, a, b, ITERATIONS, false)

  expect(run(engine, a, b, ITERATIONS, false).score).toBe(result.score)
  expect(run(engine, a, b, LOGGED_ITERATIONS, true).logs).toEqual(run(null, a, b, LOGGED_ITERATIONS, true).logs)

  return result.score
}

// Scout, warrior and mage with similar attributes at the same level
const PETS = [6, 8, 7]

describe('rust engine and ts parity for pets', () => {
  beforeAll(mockRandom)

  afterAll(restoreRandom)

  for (const a of PETS) {
    for (const b of PETS) {
      const petA = createPet(FIRE, a, 80)
      const petB = createPet(FIRE, b, 80)

      test(`${getClassName(PetModel.getPlayer(petA).Class)} vs ${getClassName(PetModel.getPlayer(petB).Class)}`, () => {
        expectParity(petA, petB)
      })
    }
  }

  test('element advantage', () => {
    // Pet 8 is a warrior in both elements
    const score = expectParity(createPet(FIRE, 8, 80), createPet(EARTH, 8, 80))

    expect(score).toBeGreaterThan(ITERATIONS / 2)
  })

  test('habitat', () => {
    const score = expectParity(createPet(FIRE, 8, 91), createHabitat(FIRE, 14))

    expect(score).toBeGreaterThan(0)
    expect(score).toBeLessThan(ITERATIONS)
  })

  test('impossible mage fight', () => {
    // Pet 10 is a mage
    expect(expectParity(createPet(SHADOW, 0, 1), createHabitat(SHADOW, 10))).toBe(0)
  })
})
