import { sequence } from '@utils/utils'
import { isLegacyEngine, saveSimulatorLog, simulatorConfig, type SimulatorLogTarget } from './debug'
import { type FightLog, type SimulatorPlayerInput, type SimulatorRun } from './types'
import { WorkerBatch } from './workers'
import type { DungeonsMessage, DungeonsResponse } from './workers/dungeons'

export type PortalFight = {
  player: SimulatorPlayerInput
  boss: SimulatorPlayerInput
  health: number
  healFirst: boolean
}

export function usePortalSimulator() {
  async function simulate(fight: PortalFight, run: SimulatorRun, log?: SimulatorLogTarget) {
    let healths: number[] = []
    let logs: FightLog[] = []

    const batch = new WorkerBatch<DungeonsResponse, DungeonsMessage>('dungeons')

    sequence(run.instances).forEach(() => {
      batch.add(
        (data) => {
          healths = healths.concat(data.results.enemyHealths)

          if (log) {
            logs = logs.concat(data.logs)
          }
        },
        {
          players: [fight.player],
          boss: fight.boss,
          iterations: run.iterations,
          hpcap: run.iterations,
          config: simulatorConfig.value,
          log: !!log,
          legacy: isLegacyEngine
        }
      )
    })

    const duration = await batch.run(run.instances)
    if (duration === null) return null

    if (log && logs.length > 0) {
      saveSimulatorLog(log, { fights: logs, players: [fight.player, fight.boss], config: simulatorConfig.value })
    }

    const attacks = simulateAttacks(healths, fight)

    return { wins: attacks.wins, bossHealths: attacks.bossHealths, damage: getDamageRange(healths), iterations: healths.length, duration }
  }

  return { simulate }
}

function simulateAttacks(healths: number[], fight: PortalFight) {
  const attacks = 28
  const wins: number[] = new Array(attacks).fill(0)
  const healthSums: number[] = new Array(attacks).fill(0)
  const healthMins: number[] = new Array(attacks).fill(1)
  const healthMaxes: number[] = new Array(attacks).fill(0)

  for (let i = 0; i < healths.length; i++) {
    let health = fight.health

    for (let attack = 0; attack < attacks; attack++) {
      if (attack > 0 || fight.healFirst) {
        health = Math.min(health + 0.1, 1)
      }

      const damage = 1 - healths[Math.floor(Math.random() * healths.length)]

      if (damage >= health) {
        wins[attack]++
        break
      }

      health -= damage

      healthSums[attack] += health
      healthMins[attack] = Math.min(healthMins[attack], health)
      healthMaxes[attack] = Math.max(healthMaxes[attack], health)
    }
  }

  let won = 0

  const bossHealths = wins.map((count, attack) => {
    won += count

    return {
      average: healthSums[attack] / healths.length,
      min: won > 0 ? 0 : healthMins[attack],
      max: won < healths.length ? healthMaxes[attack] : 0
    }
  })

  return { wins, bossHealths }
}

function getDamageRange(healths: number[]) {
  let min = 1
  let max = 0
  let total = 0

  for (const health of healths) {
    const damage = 1 - health

    min = Math.min(min, damage)
    max = Math.max(max, damage)

    total += damage
  }

  return { min, max, average: total / healths.length }
}
