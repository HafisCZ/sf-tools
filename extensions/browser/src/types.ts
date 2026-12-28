export type Site = 'live' | 'beta' | 'local'

export type Settings = {
  enabled: boolean
  site: Site
  overlay: boolean
  shortcut: boolean
}

export type Place = {
  top: number
  left: number
}

export type Size = {
  width: number
  height: number
}

export type PanelState = {
  popup: boolean
  position: Place | null
  popupSize: Size
}

export type GameState = {
  url: string
  entries: Record<string, string>
  updatedAt: number
}

export type StoredGames = Record<number, GameState>
