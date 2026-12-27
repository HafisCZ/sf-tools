import { getResponseKey, type TallyRecording, type TallyUpdate } from '../../../src/utils/extension'
import { readStorage, removeStorage, writeStorage } from './storage'
import { type GameState } from './types'

export async function readTally() {
  return readStorage('tally')
}

export async function startTally(games: GameState[]) {
  const startedAt = Date.now()
  const updates: TallyUpdate[] = []

  for (const game of games.sort((first, second) => second.updatedAt - first.updatedAt)) {
    if (!hasCharacter(updates, getCharacter(game))) {
      updates.push(createUpdate(game, Object.values(game.entries), startedAt))
    }
  }

  const recording: TallyRecording = {
    startedAt,
    updates
  }

  await writeStorage('tally', recording)

  return recording
}

export async function endTally() {
  await removeStorage('tally')
}

export async function addToTally(game: GameState, changedItems: string[]) {
  const recording = await readTally()
  if (!recording) return null

  const items = hasCharacter(recording.updates, getCharacter(game)) ? changedItems : Object.values(game.entries)
  if (items.length === 0) return null

  recording.updates.push(createUpdate(game, items, game.updatedAt))

  if (getLength(recording.updates) > MAX_LENGTH) {
    recording.updates = mergeOldestUpdates(recording.updates)
  }

  await writeStorage('tally', recording)

  return recording
}

function getCharacter(game: GameState) {
  return `${new URL(game.url).host}/${game.entries.ownplayername.split(':').slice(1).join(':')}`
}

function hasCharacter(updates: TallyUpdate[], character: string) {
  return updates.some((update) => update.character === character)
}

function createUpdate(game: GameState, items: string[], time: number): TallyUpdate {
  return {
    time,
    character: getCharacter(game),
    url: game.url,
    text: items.join('&')
  }
}

const MAX_LENGTH = 2_500_000

function getLength(updates: TallyUpdate[]) {
  return updates.reduce((length, update) => length + update.text.length, 0)
}

function mergeOldestUpdates(updates: TallyUpdate[]) {
  const half = Math.ceil(updates.length / 2)
  const starts = new Map<string, TallyUpdate>()
  const merged = new Map<string, TallyUpdate>()

  for (const update of updates.slice(0, half)) {
    if (!starts.has(update.character)) {
      starts.set(update.character, update)
    } else {
      merged.set(update.character, mergeUpdates(merged.get(update.character), update))
    }
  }

  return [...starts.values(), ...merged.values(), ...updates.slice(half)]
}

function mergeUpdates(older: TallyUpdate | undefined, newer: TallyUpdate): TallyUpdate {
  if (!older) return newer

  const items = new Map([...older.text.split('&'), ...newer.text.split('&')].map((item) => [getResponseKey(item), item]))

  return Object.assign({}, newer, { text: [...items.values()].join('&') })
}
