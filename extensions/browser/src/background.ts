import { type GameData } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { getOrigin, onSettingsChange, readSettings, type Settings } from './sites'
import { readToolList, readTools } from './tools'

type GameState = {
  url: string
  entries: Record<string, string>
}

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

let readingOrigin: string | null = null

// Reads the list when none is kept for the site, always when forced
async function updateToolList(isForced: boolean) {
  const origin = await getSynchronizationOrigin()
  if (!origin || readingOrigin === origin) return

  const kept = await readToolList()
  if (!isForced && kept?.origin === origin && kept.tools) return

  readingOrigin = origin

  await chrome.storage.local.set({ toolList: { origin, tools: null } })

  const tools = await readTools(origin)

  if (readingOrigin === origin) {
    readingOrigin = null
  }

  // The site may have changed while reading
  if ((await getSynchronizationOrigin()) !== origin) return

  await chrome.storage.local.set({ toolList: { origin, tools: tools?.length ? tools : null } })
}

// Session storage starts empty after a browser start, an install, an update or a reload
async function initialize() {
  const stored = await chrome.storage.session.get('initialized')
  if (stored.initialized) return

  await chrome.storage.session.set({ initialized: true })
  await updateToolList(true)
}

void initialize()

// Same keys as PlayaResponse.fromText, so achievement(284) and achievement(285) are one entry
function getKey(item: string) {
  return item
    .split(':')[0]
    .replace(/\(\d+?\)| /g, '')
    .split('.')[0]
    .toLowerCase()
}

async function getSynchronizationOrigin() {
  const settings = await readSettings()

  return settings.enabled ? getOrigin(settings) : null
}

async function readGame(): Promise<GameData | null> {
  const stored = await chrome.storage.session.get('game')
  const game = stored.game as GameState | undefined

  return game ? { url: game.url, text: Object.values(game.entries).join('&') } : null
}

async function readGameFor(tab: ChromeTab | undefined) {
  const origin = await getSynchronizationOrigin()

  if (!origin || !tab?.url || new URL(tab.url).origin !== origin) return null

  return readGame()
}

async function applySettings(settings: Settings) {
  if (!settings.enabled) {
    await chrome.storage.session.remove('game')

    return
  }

  const origin = getOrigin(settings)
  const game = await readGame()

  if (origin && game) {
    await sendGame(origin, game)
  }
}

// What PlayaResponse.importData reads for your own character, so the game session, mail and friends are never kept or passed on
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
  'gtsave'
])

async function storeResponse(url: string, text: string) {
  const origin = await getSynchronizationOrigin()
  const items = text.split('&').filter((item) => item.length > 0)

  if (!origin || items.length === 0) return

  const keys = items.map(getKey)

  const stored = await chrome.storage.session.get('game')
  const game = stored.game as GameState | undefined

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

  await chrome.storage.session.set({ game: { url: serverUrl, entries } })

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
