export type Site = 'live' | 'beta' | 'local'

export type Settings = {
  enabled: boolean
  site: Site
  local: string
}

export type Place = {
  top: number
  left: number
}

export type Tool = {
  name: string
  url: string
  icon: string
}

export type ToolList = {
  origin: string
  // null while reading, after a failed read and for an empty list
  tools: Tool[] | null
}

export type GameState = {
  url: string
  entries: Record<string, string>
}
