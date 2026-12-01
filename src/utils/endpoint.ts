import { Logger } from '~/core/logger'
import { Playa } from '~/playa/servers'

export type EndpointCharacter = {
  id: number
  name: string
  level: number
  char_class: CharacterClass
  server_id: number
  order: number
  is_favorite?: number
  facedata?: string
  race?: number
  gender?: number
}

export type EndpointAccount = {
  characters: EndpointCharacter[]
  token?: string
}

export type EndpointMode = 'own' | 'guild' | 'friends' | 'hall_of_fame' | 'guild_friends'

export type EndpointExecuteCharacter = {
  id: number
  username: string
  server: string
}

export type EndpointCapture = {
  data: string
}

export type EndpointWarning = {
  warning: string
  player: string
  server: string
  target: string
}

export type EndpointOpenedCharacter = {
  name: string
  server: string
  group?: string
  members: string[]
  friends: string[]
}

export type EndpointHallOfFameKind = 'players' | 'guilds'

export type EndpointHallOfFameEntry = {
  rank: number
  name: string
  count: number
  honor: number
  characterClass?: CharacterClass
}

type EndpointMessage = {
  error?: string
  warning?: string
  progress?: string
}

type EndpointOpened = {
  opened: EndpointOpenedCharacter[]
}

type EndpointHallOfFame = {
  entries: string[][]
}

type EndpointOpenParams = {
  characters: (EndpointExecuteCharacter & { version: string | null })[]
}

type EndpointHallOfFameParams = {
  kind: EndpointHallOfFameKind
  rank: number
  name: string
  before: number
  after: number
}

type EndpointCaptureParams = {
  mode: EndpointMode
  players: string[]
  guilds: string[]
}

type EndpointWindow = Window & {
  callback: ((message: EndpointMessage) => void) | null
  load(): Promise<void>
  destroy(): Promise<void>
  playaAccountLogin(server: string, username: string, password: string, remember: boolean): void
  playaAccountLoginViaToken(server: string, token: string): void
  openSession(params: EndpointOpenParams): void
  hallOfFame(params: EndpointHallOfFameParams): void
  capture(params: EndpointCaptureParams): void
  finish(): void
  closeSession(): void
}

// Players: rank, name, guild, level, honor, class. Guilds: rank, name, leader, members, honor
function parseHallOfFameEntry(kind: EndpointHallOfFameKind, row: string[]): EndpointHallOfFameEntry {
  return {
    rank: Number(row[0]),
    name: row[1] ?? '',
    count: Number(row[3]),
    honor: Number(row[4]),
    characterClass: kind === 'players' ? (Number(row[5]) as CharacterClass) : undefined
  }
}

export class EndpointController {
  #iframe: HTMLIFrameElement
  #onProgress: (percent: number) => void
  #onWarning: (warning: EndpointWarning) => void
  #window: EndpointWindow | null = null

  constructor(iframe: HTMLIFrameElement, onProgress: (percent: number) => void, onWarning: (warning: EndpointWarning) => void) {
    this.#iframe = iframe
    this.#onProgress = onProgress
    this.#onWarning = onWarning
  }

  async load() {
    await new Promise<void>((resolve) => {
      this.#iframe.addEventListener('load', () => resolve(), { once: true })

      this.#iframe.src = '/endpoint/index.html'
    })

    this.#window = this.#iframe.contentWindow as EndpointWindow

    await this.#window.load()

    Logger.log('ECLIENT', 'Client started')
  }

  async destroy() {
    this.#window?.closeSession()

    await this.#window?.destroy()

    Logger.log('ECLIENT', 'Client stopped')

    this.#iframe.src = ''
  }

  playaAccountLogin(server: string, username: string, password: string, remember: boolean) {
    Logger.log('ECLIENT', `Logging in as ${username}@${server}`)

    return this.#request<EndpointAccount>((endpoint) => endpoint.playaAccountLogin(server, username, password, remember))
  }

  playaAccountLoginViaToken(server: string, token: string) {
    Logger.log('ECLIENT', 'Logging in with remembered account')

    return this.#request<EndpointAccount>((endpoint) => endpoint.playaAccountLoginViaToken(server, token))
  }

  async open(characters: EndpointExecuteCharacter[]) {
    Logger.log('ECLIENT', `Opening ${characters.map(({ username, server }) => `${username}@${server}`).join(', ')}`)

    const version = Playa.getClientVersion()

    const response = await this.#request<EndpointOpened>((endpoint) => endpoint.openSession({ characters: characters.map((character) => ({ ...character, version })) }))

    return response.opened
  }

  async hallOfFame(kind: EndpointHallOfFameKind, rank: number, name: string, before: number, after: number) {
    const response = await this.#request<EndpointHallOfFame>((endpoint) => endpoint.hallOfFame({ kind, rank, name, before, after }))

    return response.entries.map((row) => parseHallOfFameEntry(kind, row))
  }

  async capture(mode: EndpointMode, players: string[], guilds: string[]) {
    Logger.log('ECLIENT', `Capturing ${mode} with ${players.length} players and ${guilds.length} guilds`)

    await this.#request((endpoint) => endpoint.capture({ mode, players, guilds }))
  }

  finish() {
    return this.#request<EndpointCapture>((endpoint) => endpoint.finish())
  }

  #request<TResponse>(send: (endpoint: EndpointWindow) => void) {
    const endpoint = this.#window

    if (!endpoint) {
      return Promise.reject(new Error('Endpoint is not loaded'))
    }

    return new Promise<TResponse>((resolve, reject) => {
      endpoint.callback = (message) => {
        if (message.error) {
          reject(new Error(message.error))
        } else if (message.warning) {
          this.#onWarning(message as EndpointWarning)
        } else if (message.progress) {
          this.#onProgress(Number(message.progress))
        } else {
          resolve(message as TResponse)
        }
      }

      send(endpoint)
    })
  }
}
