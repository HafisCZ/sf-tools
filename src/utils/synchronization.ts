import { onMounted, shallowRef } from 'vue'
import { useServerMessage, useWindowMessage, type GameData } from '@utils/extension'
import { PlayerModel } from '~/core/models/player'
import { PlayaResponse } from '~/data/playa-response'

type GameSynchronizationOptions = {
  snapshot: (player: PlayerModel) => unknown
  onChange: (player: PlayerModel) => void
  afterChange?: () => unknown
  afterChangeDebounce?: number
}

export const SYNCHRONIZATION_SOURCE = new URLSearchParams(window.location.search).get('sync')

export function useGameSynchronization(options: GameSynchronizationOptions) {
  const player = shallowRef<PlayerModel | null>(null)

  let lastSnapshot = ''
  let afterChangeTimer: ReturnType<typeof setTimeout> | undefined

  function readGame(game: GameData) {
    const data = PlayaResponse.importData({ log: { entries: [{ startedDateTime: new Date().toISOString(), request: { url: game.url }, response: { content: { text: game.text } } }] } })

    const raw = data.players.find((entry) => entry.own)
    if (!raw) return

    const model = new PlayerModel(raw)

    const current = JSON.stringify(options.snapshot(model))
    if (current === lastSnapshot) return

    lastSnapshot = current
    player.value = model

    options.onChange(model)

    const afterChange = options.afterChange

    if (afterChange) {
      clearTimeout(afterChangeTimer)

      afterChangeTimer = setTimeout(() => void afterChange(), options.afterChangeDebounce ?? 0)
    }
  }

  if (SYNCHRONIZATION_SOURCE) {
    useServerMessage(SYNCHRONIZATION_SOURCE).receive(readGame)
  } else if (SYNCHRONIZATION_SOURCE === '') {
    useWindowMessage('sftools-extension').receive(readGame)

    onMounted(() => {
      useWindowMessage('sftools-page').send()
      useWindowMessage('sftools-dungeons').send()
    })
  }

  return player
}
