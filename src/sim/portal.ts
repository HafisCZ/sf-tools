import { average, sequence, sum } from '@utils/utils'
import { isLegacyEngine, saveSimulatorLog, simulatorConfig, type SimulatorLogTarget } from './debug'
import { type FightLog, type SimulatorPlayerInput, type SimulatorRun } from './types'
import { WorkerBatch } from './workers'
import type { DungeonsMessage, DungeonsResponse } from './workers/dungeons'

export type PortalMember = {
  player: SimulatorPlayerInput
  attackedToday: boolean
}

export type PortalFight = {
  members: PortalMember[]
  boss: SimulatorPlayerInput
  bossHealth: number
}

export type PortalRange = {
  min: number
  max: number
  average: number
}

export type PortalResult = {
  firstDay: Date
  iterations: number
  winsPerDay: number[]
  bossHealthPerDay: PortalRange[]
  dailyDamage: PortalRange
  memberDamages: number[]
}

type SimulatedMember = {
  attackedToday: boolean
  damages: number[]
}

export function usePortalSimulator() {
  async function simulate(fight: PortalFight, run: SimulatorRun, log?: SimulatorLogTarget) {
    const members = fight.members.map((member): SimulatedMember => ({
      attackedToday: member.attackedToday,
      damages: []
    }))

    let logs: FightLog[] = []

    const batch = new WorkerBatch<DungeonsResponse, DungeonsMessage>('dungeons')

    sequence(run.instances).forEach(() => {
      fight.members.forEach((member, index) => {
        batch.add(
          (data) => {
            members[index].damages = members[index].damages.concat(data.results.enemyHealths.map((health) => 1 - health))

            if (log) {
              logs = logs.concat(data.logs)
            }
          },
          {
            players: [member.player],
            boss: fight.boss,
            iterations: run.iterations,
            hpcap: run.iterations,
            config: simulatorConfig.value,
            log: !!log,
            legacy: isLegacyEngine
          }
        )
      })
    })

    const duration = await batch.run(run.instances)
    if (duration === null) return null

    if (log && logs.length > 0) {
      saveSimulatorLog(log, {
        fights: logs,
        players: [...fight.members.map((member) => member.player), fight.boss],
        config: simulatorConfig.value
      })
    }

    return {
      result: createResult(members, fight.bossHealth, run.instances * run.iterations),
      duration
    }
  }

  return { simulate }
}

function createResult(members: SimulatedMember[], bossHealth: number, iterations: number): PortalResult {
  const startsTomorrow = members.every((member) => member.attackedToday)
  const today = new Date()

  const days = simulateDays(members, bossHealth, startsTomorrow, iterations)
  const dailyDamages = sequence(iterations).map(() => sum(members.map((member) => getRandomDamage(member))))

  return {
    firstDay: new Date(today.getFullYear(), today.getMonth(), today.getDate() + (startsTomorrow ? 1 : 0)),
    iterations,
    winsPerDay: days.winsPerDay,
    bossHealthPerDay: days.bossHealthPerDay,
    dailyDamage: getRange(dailyDamages),
    memberDamages: members.map((member) => average(member.damages))
  }
}

function getRandomDamage(member: SimulatedMember) {
  return member.damages[Math.floor(Math.random() * member.damages.length)]
}

function simulateDays(members: SimulatedMember[], bossHealth: number, startsTomorrow: boolean, iterations: number) {
  const dayCount = 28
  const winsPerDay: number[] = new Array(dayCount).fill(0)
  const healthSums: number[] = new Array(dayCount).fill(0)
  const healthMins: number[] = new Array(dayCount).fill(1)
  const healthMaxes: number[] = new Array(dayCount).fill(0)

  for (let iteration = 0; iteration < iterations; iteration++) {
    let health = bossHealth

    for (let day = 0; day < dayCount; day++) {
      const isToday = day === 0 && !startsTomorrow

      if (!isToday) {
        health = Math.min(health + 0.1, 1)
      }

      for (const member of members) {
        if (isToday && member.attackedToday) continue

        health -= getRandomDamage(member)

        if (health <= 0) break
      }

      if (health <= 0) {
        winsPerDay[day]++
        break
      }

      healthSums[day] += health
      healthMins[day] = Math.min(healthMins[day], health)
      healthMaxes[day] = Math.max(healthMaxes[day], health)
    }
  }

  let totalWins = 0

  const bossHealthPerDay = winsPerDay.map((wins, day): PortalRange => {
    totalWins += wins

    return {
      min: totalWins > 0 ? 0 : healthMins[day],
      max: totalWins < iterations ? healthMaxes[day] : 0,
      average: healthSums[day] / iterations
    }
  })

  return { winsPerDay, bossHealthPerDay }
}

function getRange(values: number[]): PortalRange {
  let min = Infinity
  let max = 0

  for (const value of values) {
    min = Math.min(min, value)
    max = Math.max(max, value)
  }

  return {
    min,
    max,
    average: average(values)
  }
}
