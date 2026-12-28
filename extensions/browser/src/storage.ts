import { type TallyRecording } from '../../../src/utils/extension'
import { type PanelState, type Place, type Settings, type StoredGames } from './types'

type StoredItems = {
  settings: Partial<Settings>
  penguin: Place
  panel: PanelState
  games: StoredGames
  tally: TallyRecording
}

const AREAS: Record<keyof StoredItems, 'local' | 'session'> = {
  settings: 'local',
  penguin: 'local',
  panel: 'local',
  games: 'session',
  tally: 'session'
}

export async function readStorage<TKey extends keyof StoredItems>(key: TKey) {
  const stored = await chrome.storage[AREAS[key]].get(key)

  return (stored[key] as StoredItems[TKey] | undefined) ?? null
}

export function writeStorage<TKey extends keyof StoredItems>(key: TKey, value: StoredItems[TKey]) {
  return chrome.storage[AREAS[key]].set({ [key]: value })
}

export function removeStorage(key: keyof StoredItems) {
  return chrome.storage[AREAS[key]].remove(key)
}

function createPromiseQueue() {
  let last: Promise<unknown> = Promise.resolve()

  return function enqueue<TResult>(task: () => Promise<TResult>) {
    const result = last.then(task)

    last = result.catch((error: unknown) => console.error(error))

    return result
  }
}

export const enqueue = createPromiseQueue()

export function onStorageChange<TKey extends keyof StoredItems>(key: TKey, listener: (value: StoredItems[TKey] | null) => void) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== AREAS[key] || !changes[key]) return

    listener((changes[key].newValue as StoredItems[TKey] | undefined) ?? null)
  })
}
