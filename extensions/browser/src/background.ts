import { getResponseKey, type GameData, type TallyRequest, type TallyStatus } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { getOrigin, getSynchronizationOrigin, onSettingsChange } from './sites'
import { readStorage, removeStorage, writeStorage } from './storage'
import { addToTally, endTally, readTally, startTally } from './tally'
import { type GameState, type Settings } from './types'

const gameMessage = useExtensionMessage('game')
const tallyMessage = useExtensionMessage('tally')
const tallyLookMessage = useExtensionMessage('tally-look')

let queue: Promise<unknown> = Promise.resolve()

function enqueue<TResult>(task: () => Promise<TResult>) {
  const result = queue.then(task)

  queue = result.catch((error: unknown) => console.error(error))

  return result
}

useExtensionMessage('response').receive((data, sender) => {
  const gameTab = sender.tab?.id
  if (gameTab === undefined) return

  void enqueue(() => storeResponse(data.url, data.text, gameTab))
})

useExtensionMessage('open').receive(() => {
  void openSite()
})

useExtensionMessage('read').receive((_data, sender) => readGameFor(sender))

useExtensionMessage('tally-request').receive((request, sender) => enqueue(() => answerTallyRequest(request, sender)))

useExtensionMessage('tally-look-request').receive(async () => ({ isRunning: (await readTally()) !== null }))

onSettingsChange((settings) => {
  void enqueue(() => applySettings(settings))
})

chrome.tabs.onRemoved.addListener((tabId) => {
  void enqueue(() => removeGame(tabId))
})

function getGameData(game: GameState): GameData {
  return {
    url: game.url,
    text: Object.values(game.entries).join('&')
  }
}

async function readGame(tabId?: number) {
  const games = (await readStorage('games')) ?? {}
  const latestGame = Object.values(games).sort((first, second) => second.updatedAt - first.updatedAt)[0] as GameState | undefined

  const game = (tabId === undefined ? undefined : games[tabId]) ?? latestGame

  return game ? getGameData(game) : null
}

async function removeGame(tabId: number) {
  const games = await readStorage('games')
  if (!games?.[tabId] || Object.keys(games).length === 1) return

  delete games[tabId]

  await writeStorage('games', games)
}

async function getOriginFor(sender: ChromeSender) {
  const origin = await getSynchronizationOrigin()

  return origin && sender.url && new URL(sender.url).origin === origin ? origin : null
}

async function readGameFor(sender: ChromeSender) {
  if (!(await getOriginFor(sender))) return null

  return readGame(sender.tab?.id)
}

async function answerTallyRequest(request: TallyRequest, sender: ChromeSender): Promise<TallyStatus | null> {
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

async function readOpenGames() {
  const games = (await readStorage('games')) ?? {}
  const tabs = await chrome.tabs.query({})

  return tabs.flatMap((tab) => (tab.id !== undefined && tab.id in games ? [games[tab.id]] : []))
}

async function sendTally(origin: string, status: TallyStatus) {
  const tabs = await findSynchronizationTabs(origin)
  const games = (await readStorage('games')) ?? {}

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

async function applySettings(settings: Settings) {
  if (!settings.enabled) {
    if (await readTally()) {
      await endTally()
      await sendTally(getOrigin(settings), { recording: null })
      await sendTallyLook(false)
    }

    await removeStorage('games')

    return
  }

  const game = await readGame()

  if (game) {
    await sendGame(getOrigin(settings), game)
  }
}

// What PlayaResponse.importData reads for your own character and guild, so the game session, mail and friends are never kept or passed on
const KEPT_KEYS = new Set([
  'serverversion',
  'ownplayername',
  'ownplayersavecharacter',
  'ownplayersave',
  'ownplayersavepotions',
  'ownplayersaveequipment',
  'characterstatus',
  'fortress',
  'fortressstorage',
  'fortresschest',
  'owngroupname',
  'owngroupsave',
  'owngrouprank',
  'owngroupmember',
  'owngroupknights',
  'owngroupdescription',
  'charactergroup',
  'unitlevel',
  'achievement',
  'ownpets',
  'owntower',
  'dummies',
  'dummieequipment',
  'companionequipment',
  'backpack',
  'storeitemsshakes',
  'storeitemsfidget',
  'scrapbook',
  'legendaries',
  'witchshop',
  'witch',
  'idle',
  'calenderinfo',
  'itemlevelshop',
  'resources',
  'dailytasklist',
  'dailytaskrewardpreview',
  'eventtasklist',
  'eventtaskrewardpreview',
  'owndescription',
  'arcanetoilet',
  'deedsandtitlesplayersave',
  'adventure',
  'wheel',
  'dice',
  'dungeonprogresslight',
  'dungeonprogressshadow',
  'dungeonprogressclass',
  'portalprogress',
  'gtsave',
  'gtraidparticipants',
  'gtraidparticipantsyesterday'
])

async function storeResponse(url: string, text: string, gameTab: number) {
  const origin = await getSynchronizationOrigin()
  const items = text.split('&').filter((item) => item.length > 0)

  if (!origin || items.length === 0) return

  const keys = items.map(getResponseKey)

  const games = (await readStorage('games')) ?? {}

  // Only the login response has the server version, it holds the whole save
  const entries = keys.includes('serverversion') ? {} : Object.assign({}, games[gameTab]?.entries)

  const changedItems = items.filter((item, index) => KEPT_KEYS.has(keys[index]) && entries[keys[index]] !== item)

  for (const item of changedItems) {
    entries[getResponseKey(item)] = item
  }

  if (!entries.ownplayername) return

  // The request address carries the session id, the site only needs the server from it
  const address = new URL(url)

  const game: GameState = {
    url: `${address.origin}${address.pathname}`,
    entries,
    updatedAt: Date.now()
  }

  games[gameTab] = game

  await writeStorage('games', games)

  await sendGame(origin, getGameData(game), gameTab)

  const recording = await addToTally(game, changedItems)

  if (recording) {
    await sendTally(origin, { recording })
  }
}

async function sendGame(origin: string, game: GameData, gameTab?: number) {
  for (const tab of await findSynchronizationTabs(origin)) {
    if (tab.id !== undefined) {
      void gameMessage.send(game, tab.id)
    }
  }

  if (gameTab !== undefined) {
    void gameMessage.send(game, gameTab)
  }
}

async function findSynchronizationTabs(origin: string) {
  const target = new URL(origin)

  // Match patterns take no port
  const tabs = await chrome.tabs.query({ url: `${target.protocol}//${target.hostname}/*` })

  return tabs.filter((tab) => {
    if (!tab.url) return false

    const url = new URL(tab.url)

    return url.origin === origin && url.searchParams.has('sync')
  })
}

// The synced tab used last, otherwise the index in a new tab
async function openSite() {
  const origin = await getSynchronizationOrigin()
  if (!origin) return

  const tabs = await findSynchronizationTabs(origin)
  const tab = tabs.sort((first, second) => (second.lastAccessed ?? 0) - (first.lastAccessed ?? 0))[0]

  if (tab?.id !== undefined) {
    await chrome.tabs.update(tab.id, { active: true })
    await chrome.windows.update(tab.windowId, { focused: true })
  } else {
    await chrome.tabs.create({ url: `${origin}/index.html?sync` })
  }
}
