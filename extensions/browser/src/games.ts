import { getResponseKey, type GameData } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { findSynchronizationTabs, getOrigin, getOriginFor, getSynchronizationOrigin, onSettingsChange } from './sites'
import { enqueue, readStorage, removeStorage, writeStorage } from './storage'
import { type GameState, type Settings } from './types'

type GameUpdate = {
  origin: string
  game: GameState
  changedItems: string[]
}

const updateListeners: ((update: GameUpdate) => Promise<void>)[] = []
const clearListeners: ((origin: string) => Promise<void>)[] = []

export function onGameUpdate(listener: (update: GameUpdate) => Promise<void>) {
  updateListeners.push(listener)
}

export function onGamesClear(listener: (origin: string) => Promise<void>) {
  clearListeners.push(listener)
}

const gameMessage = useExtensionMessage('game')

useExtensionMessage('response').receive((data, sender) => {
  const gameTab = sender.tab?.id
  if (gameTab === undefined) return

  void enqueue(() => storeResponse(data.url, data.text, gameTab))
})

useExtensionMessage('read').receive((_data, sender) => readGameFor(sender))

onSettingsChange((settings) => {
  void enqueue(() => applySettings(settings))
})

chrome.tabs.onRemoved.addListener((tabId) => {
  void enqueue(() => removeGame(tabId))
})

export async function readGames() {
  return (await readStorage('games')) ?? {}
}

export async function readOpenGames() {
  const games = await readGames()
  const tabs = await chrome.tabs.query({})

  return tabs.flatMap((tab) => (tab.id !== undefined && tab.id in games ? [games[tab.id]] : []))
}

function getGameData(game: GameState): GameData {
  return {
    url: game.url,
    text: Object.values(game.entries).join('&')
  }
}

async function readGame(tabId?: number) {
  const games = await readGames()
  const latestGame = Object.values(games).sort((first, second) => second.updatedAt - first.updatedAt)[0] as GameState | undefined

  const game = (tabId === undefined ? undefined : games[tabId]) ?? latestGame

  return game ? getGameData(game) : null
}

async function readGameFor(sender: ChromeSender) {
  if (!(await getOriginFor(sender))) return null

  return readGame(sender.tab?.id)
}

async function removeGame(tabId: number) {
  const games = await readStorage('games')
  if (!games?.[tabId] || Object.keys(games).length === 1) return

  delete games[tabId]

  await writeStorage('games', games)
}

async function applySettings(settings: Settings) {
  const origin = getOrigin(settings)

  if (!settings.enabled) {
    for (const listener of clearListeners) {
      await listener(origin)
    }

    await removeStorage('games')

    return
  }

  const game = await readGame()

  if (game) {
    await sendGame(origin, game)
  }
}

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

  const games = await readGames()

  const entries = keys.includes('serverversion') ? {} : Object.assign({}, games[gameTab]?.entries)

  const changedItems = items.filter((item, index) => KEPT_KEYS.has(keys[index]) && entries[keys[index]] !== item)

  for (const item of changedItems) {
    entries[getResponseKey(item)] = item
  }

  if (!entries.ownplayername) return

  const address = new URL(url)

  const game: GameState = {
    url: `${address.origin}${address.pathname}`,
    entries,
    updatedAt: Date.now()
  }

  games[gameTab] = game

  await writeStorage('games', games)

  await sendGame(origin, getGameData(game), gameTab)

  for (const listener of updateListeners) {
    await listener({
      origin,
      game,
      changedItems
    })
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
