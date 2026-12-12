import { onMounted, ref, shallowRef, watch } from 'vue'
import { useServerMessage, useWindowMessage, type GameData } from '@utils/extension'
import { GroupModel } from '~/core/models/group'
import { PlayerModel } from '~/core/models/player'
import { PlayaResponse } from '~/data/playa-response'

type GameSynchronizationOptions = {
  snapshot: (player: PlayerModel) => unknown
  onChange: (player: PlayerModel) => void
  afterChange?: () => unknown
  afterChangeDebounce?: number
  isBusy?: () => boolean
}

export const SYNCHRONIZATION_SOURCE = new URLSearchParams(window.location.search).get('sync')

export function useGameSynchronization(options: GameSynchronizationOptions) {
  const player = shallowRef<PlayerModel | null>(null)
  const isAfterChangeDue = ref(false)

  let lastSnapshot = ''
  let afterChangeTimer: ReturnType<typeof setTimeout> | undefined

  watch([isAfterChangeDue, () => options.isBusy?.() ?? false], ([isDue, isBusy]) => {
    if (!isDue || isBusy) return

    isAfterChangeDue.value = false

    void options.afterChange?.()
  })

  function readGame(game: GameData) {
    const data = PlayaResponse.importData({ log: { entries: [{ startedDateTime: new Date().toISOString(), request: { url: game.url }, response: { content: { text: game.text } } }] } })

    const raw = data.players.find((entry) => entry.own)
    if (!raw) return

    const model = new PlayerModel(raw)
    const group = data.groups.find((entry) => entry.identifier === raw.group)

    model.injectGroup(group && new GroupModel(group))

    const current = JSON.stringify(options.snapshot(model))
    if (current === lastSnapshot) return

    lastSnapshot = current
    player.value = model

    options.onChange(model)

    clearTimeout(afterChangeTimer)

    afterChangeTimer = setTimeout(() => {
      isAfterChangeDue.value = true
    }, options.afterChangeDebounce ?? 0)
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
