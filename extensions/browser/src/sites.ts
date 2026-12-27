import { onStorageChange, readStorage } from './storage'
import { type Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  site: 'live',
  overlay: true,
  tab: true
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

// The site that gets the game data, null while the extension is off
export async function getSynchronizationOrigin() {
  const settings = await readSettings()

  return settings.enabled ? getOrigin(settings) : null
}
