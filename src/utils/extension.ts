export type GameData = {
  url: string
  text: string
}

/**
 * The first update of a character is its whole save, later ones hold only what changed
 */
export type TallyUpdate = {
  time: number
  character: string
  url: string
  text: string
}

export type TallyRecording = {
  startedAt: number
  updates: TallyUpdate[]
}

export type TallyStatus = {
  recording: TallyRecording | null
}

export type TallyRequest = {
  action: 'read' | 'start' | 'end'
}

type WindowMessages = {
  'sftools-hook': GameData
  'sftools-page': null
  'sftools-dungeons': null
  'sftools-extension': GameData
  'sftools-tally-request': TallyRequest
  'sftools-tally': TallyStatus
}

type WindowMessageEnvelope<TData> = {
  source?: unknown
  data: TData
}

// Same keys as PlayaResponse.fromText, so achievement(284) and achievement(285) are one entry
export function getResponseKey(item: string) {
  return item
    .split(':')[0]
    .replace(/\(\d+?\)| /g, '')
    .split('.')[0]
    .toLowerCase()
}

export function useWindowMessage<TName extends keyof WindowMessages>(name: TName) {
  type Data = WindowMessages[TName]

  return {
    send(...args: Data extends null ? [] : [data: Data]) {
      window.postMessage({ source: name, data: args[0] ?? null }, window.location.origin)
    },
    receive(listener: (data: Data) => void) {
      function handleMessage(event: MessageEvent<WindowMessageEnvelope<Data> | null>) {
        if (event.source === window && event.data?.source === name) {
          listener(event.data.data)
        }
      }

      window.addEventListener('message', handleMessage)
    }
  }
}

type ServerListeners = {
  game: (data: GameData) => void
  tally: (status: TallyStatus) => void
}

export function useServerMessage(address: string) {
  return {
    receive(listeners: ServerListeners) {
      const source = new EventSource(`http://${address}`)

      source.addEventListener('message', (event: MessageEvent<string>) => {
        listeners.game(JSON.parse(event.data) as GameData)
      })

      source.addEventListener('tally', (event: MessageEvent<string>) => {
        listeners.tally(JSON.parse(event.data) as TallyStatus)
      })

      return () => source.close()
    },
    async requestTally(action: TallyRequest['action']) {
      try {
        await fetch(`http://${address}/tally/${action}`, { method: 'POST' })
      } catch (error) {
        console.warn(error)
      }
    }
  }
}
