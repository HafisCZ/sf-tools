import { onStorageChange, readStorage } from './storage'
import { type Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  site: 'live',
  local: 'http://localhost:5173',
  overlay: true,
  tab: true
}

const ORIGINS = {
  live: 'https://sftools.mar21.eu',
  beta: 'https://beta.sftools.mar21.eu'
}

export function getOrigin(settings: Settings) {
  if (settings.site !== 'local') return ORIGINS[settings.site]

  const address = settings.local.trim()

  try {
    const url = new URL(address.includes('://') ? address : `http://${address}`)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null
  } catch {
    return null
  }
}

export async function readSettings(): Promise<Settings> {
  return Object.assign({}, DEFAULT_SETTINGS, await readStorage('settings'))
}

export function onSettingsChange(listener: (settings: Settings) => void) {
  onStorageChange('settings', (settings) => listener(Object.assign({}, DEFAULT_SETTINGS, settings)))
}

// The site that gets the game data, null while the extension is off
export async function getSynchronizationOrigin() {
  const settings = await readSettings()

  return settings.enabled ? getOrigin(settings) : null
}
