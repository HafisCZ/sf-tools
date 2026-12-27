import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useEditDetection } from '@utils/edits'
import { useServerMessage, useWindowMessage, type GameData, type TallyRequest } from '@utils/extension'
import { GroupModel } from '~/core/models/group'
import { PlayerModel } from '~/core/models/player'
import { PlayaResponse } from '~/data/playa-response'

type GameSynchronizationOptions = {
  snapshot: (player: PlayerModel) => unknown
  onChange?: (player: PlayerModel, previous: PlayerModel | null) => void
  fields?: () => unknown
  afterChange?: () => unknown
  afterChangeDebounce?: number
  isBusy?: () => boolean
}

export type GameSynchronization = ReturnType<typeof useGameSynchronization>

const source = ref(new URLSearchParams(window.location.search).get('sync'))

function readLastSource() {
  try {
    if (source.value !== null) {
      sessionStorage.setItem('synchronization_source', source.value)
    }

    return sessionStorage.getItem('synchronization_source')
  } catch {
    return null
  }
}

const lastSource = readLastSource()

export function withSynchronizationParameter(page: string) {
  if (source.value === null) return page

  return source.value === '' ? `${page}?sync` : `${page}?sync=${source.value}`
}

export function requestTally(action: TallyRequest['action']) {
  if (source.value === '') {
    useWindowMessage('sftools-tally-request').send({ action })
  } else if (source.value && action !== 'read') {
    void useServerMessage(source.value).requestTally(action)
  }
}

export function readOwnPlayer(game: GameData, time: number) {
  const data = PlayaResponse.importData({ log: { entries: [{ startedDateTime: new Date(time).toISOString(), request: { url: game.url }, response: { content: { text: game.text } } }] } })

  const raw = data.players.find((entry) => entry.own)
  if (!raw) return null

  const model = new PlayerModel(raw)
  const group = data.groups.find((entry) => entry.identifier === raw.group)

  model.injectGroup(group && new GroupModel(group))

  return model
}

export function useGameSynchronization(options: GameSynchronizationOptions) {
  const player = shallowRef<PlayerModel | null>(null)

  const isActive = computed(() => source.value !== null)
  const isAvailable = computed(() => source.value !== null || lastSource !== null)

  const isPaused = ref(false)
  const isAfterChangeDue = ref(false)

  let lastGame: GameData | null = null
  let lastSnapshot = ''
  let afterChangeTimer: ReturnType<typeof setTimeout> | undefined
  let closeServer: (() => void) | undefined

  const { markFilled } = useEditDetection(() => options.fields?.(), pause)

  watch([isAfterChangeDue, () => options.isBusy?.() ?? false], ([isDue, isBusy]) => {
    if (!isDue || isBusy) return

    isAfterChangeDue.value = false

    void options.afterChange?.()
  })

  function cancelAfterChange() {
    isAfterChangeDue.value = false

    clearTimeout(afterChangeTimer)
  }

  function receiveGame(game: GameData) {
    if (!isActive.value) return

    lastGame = game

    if (!isPaused.value) {
      readGame(game)
    }
  }

  function readGame(game: GameData) {
    const model = readOwnPlayer(game, Date.now())
    if (!model) return

    const current = JSON.stringify(options.snapshot(model))
    if (current === lastSnapshot) return

    const previous = player.value

    lastSnapshot = current
    player.value = model

    options.onChange?.(model, previous)

    markFilled()

    clearTimeout(afterChangeTimer)

    afterChangeTimer = setTimeout(() => {
      isAfterChangeDue.value = true
    }, options.afterChangeDebounce ?? 0)
  }

  function pause() {
    if (!player.value) return

    isPaused.value = true

    cancelAfterChange()
  }

  function resume() {
    isPaused.value = false
    lastSnapshot = ''

    if (lastGame) {
      readGame(lastGame)
    }
  }

  function togglePause() {
    if (isPaused.value) {
      resume()
    } else {
      pause()
    }
  }

  function turnOff() {
    const url = new URL(window.location.href)

    url.searchParams.delete('sync')

    window.history.replaceState(window.history.state, '', url)

    source.value = null
    player.value = null

    closeServer?.()

    cancelAfterChange()
  }

  let isListening = false

  function listen() {
    if (source.value) {
      closeServer = useServerMessage(source.value).receive({
        game: receiveGame,
        tally: useWindowMessage('sftools-tally').send
      })
    } else if (!isListening) {
      isListening = true

      useWindowMessage('sftools-extension').receive(receiveGame)
    }
  }

  function requestGame() {
    useWindowMessage('sftools-page').send()
    useWindowMessage('sftools-dungeons').send()
  }

  function turnOn() {
    const url = new URL(window.location.href)

    url.searchParams.set('sync', lastSource ?? '')

    window.history.replaceState(window.history.state, '', url)

    source.value = lastSource
    isPaused.value = false
    lastSnapshot = ''

    listen()

    if (source.value === '') {
      requestGame()
    }
  }

  if (source.value !== null) {
    listen()

    if (source.value === '') {
      onMounted(requestGame)
    }
  }

  return reactive({ player, isActive, isAvailable, isPaused, pause, togglePause, turnOff, turnOn })
}
