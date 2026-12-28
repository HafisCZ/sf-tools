import { getResponseKey, type TallyRecording, type TallyRequest, type TallyStatus, type TallyUpdate } from '../../../src/utils/extension'
import { onGamesClear, onGameUpdate, readGames, readOpenGames } from './games'
import { useExtensionMessage } from './messages'
import { findSynchronizationTabs, getOriginFor } from './sites'
import { enqueue, readStorage, removeStorage, writeStorage } from './storage'
import { type GameState } from './types'

const tallyMessage = useExtensionMessage('tally')
const tallyLookMessage = useExtensionMessage('tally-look')

useExtensionMessage('tally-request').receive((request, sender) => enqueue(() => answerRequest(request, sender)))

useExtensionMessage('tally-look-request').receive(async () => ({ isRunning: (await readTally()) !== null }))

onGameUpdate(async (update) => {
  const recording = await addToTally(update.game, update.changedItems)

  if (recording) {
    await sendTally(update.origin, { recording })
  }
})

onGamesClear(async (origin) => {
  if (!(await readTally())) return

  await endTally()
  await sendTally(origin, { recording: null })
  await sendTallyLook(false)
})

async function answerRequest(request: TallyRequest, sender: ChromeSender): Promise<TallyStatus | null> {
  const origin = await getOriginFor(sender)
  if (!origin) return null

  if (request.action === 'read') return { recording: await readTally() }

  const status: TallyStatus = { recording: null }

  if (request.action === 'start') {
    status.recording = await startTally(await readOpenGames())
  } else {
    await endTally()
  }

  await sendTally(origin, status)
  await sendTallyLook(status.recording !== null)

  return status
}

async function sendTally(origin: string, status: TallyStatus) {
  const tabs = await findSynchronizationTabs(origin)
  const games = await readGames()

  for (const tabId of [...tabs.flatMap((tab) => tab.id ?? []), ...Object.keys(games).map(Number)]) {
    void tallyMessage.send(status, tabId)
  }
}

async function sendTallyLook(isRunning: boolean) {
  for (const tab of await chrome.tabs.query({})) {
    if (tab.id !== undefined) {
      void tallyLookMessage.send({ isRunning }, tab.id)
    }
  }
}

async function readTally() {
  return readStorage('tally')
}

async function startTally(games: GameState[]) {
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

async function endTally() {
  await removeStorage('tally')
}

async function addToTally(game: GameState, changedItems: string[]) {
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
