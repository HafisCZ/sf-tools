import { onStorageChange, readStorage } from './storage'
import { type Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  site: 'live',
  overlay: true,
  shortcut: true
}

const ORIGINS = {
  live: 'https://sftools.mar21.eu',
  beta: 'https://beta.sftools.mar21.eu',
  local: 'http://localhost:5173'
}

export function getOrigin(settings: Settings) {
  return ORIGINS[settings.site]
}

export async function readSettings(): Promise<Settings> {
  return Object.assign({}, DEFAULT_SETTINGS, await readStorage('settings'))
}

export function onSettingsChange(listener: (settings: Settings) => void) {
  onStorageChange('settings', (settings) => listener(Object.assign({}, DEFAULT_SETTINGS, settings)))
}

export function isShortcut(event: KeyboardEvent) {
  return event.key === 'F2' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey
}

export async function getSynchronizationOrigin() {
  const settings = await readSettings()

  return settings.enabled ? getOrigin(settings) : null
}

export async function getOriginFor(sender: ChromeSender) {
  const origin = await getSynchronizationOrigin()

  return origin && sender.url && new URL(sender.url).origin === origin ? origin : null
}

export async function findSynchronizationTabs(origin: string) {
  const target = new URL(origin)

  const tabs = await chrome.tabs.query({ url: `${target.protocol}//${target.hostname}/*` })

  return tabs.filter((tab) => {
    if (!tab.url) return false

    const url = new URL(tab.url)

    return url.origin === origin && url.searchParams.has('sync')
  })
}
