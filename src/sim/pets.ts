import { computed, onScopeDispose, shallowReactive, watch } from 'vue'
import { sequence } from '@utils/utils'
import { isLegacyEngine, saveSimulatorLog, simulatorConfig, type SimulatorLogTarget } from './debug'
import { type FightLog, type SimulatorRun } from './types'
import { WorkerBatch } from './workers'
import { SimulatorModel } from './workers/base'
import { PetModel, type PetFightResponse, type PetsMessage, type SimulatorPet } from './workers/pets'

export type PetMatch = {
  id: string
  pet: SimulatorPet
  enemy: SimulatorPet
}

type KeyedMatch = PetMatch & {
  key: string
}

type PetScore = {
  score: number
  fights: number
}

type PetStep = {
  match: KeyedMatch
  iterations: number
}

const FIRST_STEP = 100000

export function usePetSimulator(options: { matches: () => PetMatch[]; run: () => SimulatorRun | null }) {
  const scores = shallowReactive(new Map<string, PetScore>())
  const lastChances = shallowReactive(new Map<string, number>())

  let batch: WorkerBatch<PetFightResponse, PetsMessage> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let isWaiting = false
  let isRunning = false

  const matches = computed((): KeyedMatch[] => {
    const config = JSON.stringify(simulatorConfig.value)

    return options.matches().map((match) => ({
      ...match,
      key: `${getPetKey(match.pet)}/${getPetKey(match.enemy)}/${config}`
    }))
  })

  const changeText = computed(() => JSON.stringify([options.run(), matches.value.map((match) => match.key)]))

  watch(changeText, scheduleSimulation, { immediate: true })

  onScopeDispose(() => {
    clearTimeout(timer)

    batch?.cancel()
  })

  function scheduleSimulation() {
    batch?.skip(() => true)

    clearTimeout(timer)

    isWaiting = true

    timer = setTimeout(() => {
      isWaiting = false

      void simulate()
    }, 250)
  }

  async function simulate() {
    if (isRunning) return

    isRunning = true

    rememberChances()

    let steps = getSteps()

    while (steps.length > 0) {
      await runSteps(steps)

      rememberChances()

      steps = getSteps()
    }

    isRunning = false
  }

  function getSteps(): PetStep[] {
    const run = options.run()

    if (!run || isWaiting) return []

    const unfinished = matches.value.filter((match) => getScore(match).fights < run.iterations)
    const unseen = unfinished.filter((match) => getScore(match).fights < FIRST_STEP)

    if (unseen.length > 0) {
      return unseen.map((match) => ({
        match,
        iterations: Math.min(FIRST_STEP, run.iterations) - getScore(match).fights
      }))
    }

    const stepsPerMatch = Math.max(1, Math.floor(run.instances / unfinished.length))

    return unfinished.flatMap((match) => splitFights(match, run.iterations - getScore(match).fights, stepsPerMatch))
  }

  async function runSteps(steps: PetStep[]) {
    batch = new WorkerBatch<PetFightResponse, PetsMessage>('pets', { silent: true })

    for (const step of steps) {
      batch.add((data) => addScore(step, data.score), {
        players: [step.match.pet, step.match.enemy],
        iterations: step.iterations,
        config: simulatorConfig.value,
        legacy: isLegacyEngine
      })
    }

    await batch.run(options.run()?.instances ?? 1)

    batch = null
  }

  function getScore(match: KeyedMatch): PetScore {
    return (
      scores.get(match.key) ?? {
        score: 0,
        fights: 0
      }
    )
  }

  function addScore(step: PetStep, score: number) {
    const previous = getScore(step.match)

    scores.set(step.match.key, {
      score: previous.score + score,
      fights: previous.fights + step.iterations
    })
  }

  function getChance(match: KeyedMatch) {
    const result = getScore(match)

    return result.fights > 0 ? (100 * result.score) / result.fights : null
  }

  function getResult(id: string) {
    const match = matches.value.find((entry) => entry.id === id)

    if (!match) {
      return {
        chance: null,
        isOutdated: false
      }
    }

    const chance = getChance(match)

    return {
      chance: chance ?? lastChances.get(id) ?? null,
      isOutdated: chance === null
    }
  }

  function rememberChances() {
    for (const match of matches.value) {
      const chance = getChance(match)

      if (chance !== null) {
        lastChances.set(match.id, chance)
      }
    }
  }

  function forgetChances() {
    lastChances.clear()
  }

  async function simulateLogged(pet: SimulatorPet, enemy: SimulatorPet, iterations: number, target: SimulatorLogTarget) {
    let logs: FightLog[] = []

    const logBatch = new WorkerBatch<PetFightResponse, PetsMessage>('pets')

    logBatch.add(
      (data) => {
        logs = data.logs
      },
      {
        players: [pet, enemy],
        iterations,
        config: simulatorConfig.value,
        log: true,
        legacy: isLegacyEngine
      }
    )

    await logBatch.run(1)

    if (logs.length === 0) return

    saveSimulatorLog(target, {
      fights: logs,
      players: [pet, enemy].map((entry) => SimulatorModel.normalize(PetModel.getPlayer(entry))),
      config: simulatorConfig.value
    })
  }

  return { getResult, forgetChances, simulateLogged }
}

// Only the values that change the fight, so two ways to get the same bonus share one result
function getPetKey(pet: SimulatorPet) {
  if (pet.Boss) {
    return `${pet.Type}-${pet.Pet}`
  }

  const bonus = PetModel.getBonus(pet.Pack, pet.At100, pet.At150, pet.At200)

  return `${pet.Type}-${pet.Pet}-${pet.Level}-${bonus}-${pet.Gladiator}`
}

const NEXT_STEP = 500000

function splitFights(match: KeyedMatch, fights: number, maxSteps: number): PetStep[] {
  const count = Math.min(maxSteps, Math.ceil(fights / NEXT_STEP))

  return sequence(count).map((index) => ({
    match,
    iterations: Math.min(NEXT_STEP, fights - index * NEXT_STEP)
  }))
}
