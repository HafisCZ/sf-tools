import { type GameData } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { getOrigin, getSynchronizationOrigin, onSettingsChange } from './sites'
import { readStorage, removeStorage, writeStorage } from './storage'
import { updateToolList } from './tools'
import { type Settings } from './types'

const gameMessage = useExtensionMessage('game')

let queue = Promise.resolve()

useExtensionMessage('response').receive((data) => {
  queue = queue.then(() => storeResponse(data.url, data.text)).catch((error: unknown) => console.error(error))
})

useExtensionMessage('readTools').receive(() => {
  void updateToolList(false)
})

useExtensionMessage('open').receive((address) => {
  void openTool(address)
})

useExtensionMessage('read').receive((_data, tab) => readGameFor(tab))

onSettingsChange((settings) => {
  queue = queue.then(() => applySettings(settings)).catch((error: unknown) => console.error(error))

  void updateToolList(false)
})

// The start mark is in session storage, which is empty after a browser start, an install, an update or a reload
async function initialize() {
  const isInitialized = await readStorage('initialized')
  if (isInitialized) return

  await writeStorage('initialized', true)
  await updateToolList(true)
}

void initialize()

async function readGame(): Promise<GameData | null> {
  const game = await readStorage('game')

  return game ? { url: game.url, text: Object.values(game.entries).join('&') } : null
}

async function readGameFor(tab: ChromeTab | undefined) {
  const origin = await getSynchronizationOrigin()

  if (!origin || !tab?.url || new URL(tab.url).origin !== origin) return null

  return readGame()
}

async function applySettings(settings: Settings) {
  if (!settings.enabled) {
    await removeStorage('game')

    return
  }

  const origin = getOrigin(settings)
  const game = await readGame()

  if (origin && game) {
    await sendGame(origin, game)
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

// Same keys as PlayaResponse.fromText, so achievement(284) and achievement(285) are one entry
function getKey(item: string) {
  return item
    .split(':')[0]
    .replace(/\(\d+?\)| /g, '')
    .split('.')[0]
    .toLowerCase()
}

async function storeResponse(url: string, text: string) {
  const origin = await getSynchronizationOrigin()
  const items = text.split('&').filter((item) => item.length > 0)

  if (!origin || items.length === 0) return

  const keys = items.map(getKey)

  const game = await readStorage('game')

  // Only the login response has the server version, it holds the whole save
  const entries = keys.includes('serverversion') ? {} : Object.assign({}, game?.entries)

  items.forEach((item, index) => {
    if (KEPT_KEYS.has(keys[index])) {
      entries[keys[index]] = item
    }
  })

  // The request address carries the session id, the site only needs the server from it
  const address = new URL(url)
  const serverUrl = `${address.origin}${address.pathname}`

  await writeStorage('game', { url: serverUrl, entries })

  await sendGame(origin, { url: serverUrl, text: Object.values(entries).join('&') })
}

async function sendGame(origin: string, game: GameData) {
  for (const tab of await findSynchronizationTabs(origin)) {
    if (tab.id !== undefined) {
      void gameMessage.send(game, tab.id)
    }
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

async function openTool(address: string) {
  const origin = await getSynchronizationOrigin()
  const url = new URL(address)
  if (!origin || url.origin !== origin) return

  const tab = (await findSynchronizationTabs(origin)).find((entry) => entry.url && new URL(entry.url).pathname === url.pathname)

  if (tab?.id !== undefined) {
    await chrome.tabs.update(tab.id, { active: true })
    await chrome.windows.update(tab.windowId, { focused: true })
  } else {
    await chrome.tabs.create({ url: `${origin}${url.pathname}?sync` })
  }
}
