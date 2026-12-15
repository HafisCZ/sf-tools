export type Site = 'live' | 'beta' | 'local'

export type Settings = {
  enabled: boolean
  site: Site
  local: string
  overlay: boolean
}

export type Place = {
  top: number
  left: number
}

export type GameState = {
  url: string
  entries: Record<string, string>
}
