import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { getResponseKey, useWindowMessage, type TallyRecording, type TallyRequest, type TallyStatus, type TallyUpdate } from '@utils/extension'
import { hasExtensionSynchronization, readOwnPlayer } from '@utils/synchronization'
import { type PlayerModel } from '~/core/models/player'
import { createTallyChange, readTallyState, type TallyChange, type TallyState } from './tally'

export type TallyCharacter = {
  key: string
  entries: Record<string, string>
  player: PlayerModel
  start: TallyState
  current: TallyState
  changes: TallyChange[]
}

const ANSWER_TIMEOUT = 3000

export function useTallyRecording() {
  const characters = shallowRef<TallyCharacter[]>([])

  const startedAt = ref<number | null>(null)
  const endedAt = ref<number | null>(null)
  const isUnanswered = ref(false)

  const isRunning = computed(() => startedAt.value !== null && endedAt.value === null)

  const requestMessage = useWindowMessage('sftools-tally-request')

  let updateCount = 0
  let answerTimer: ReturnType<typeof setTimeout> | undefined

  function request(action: TallyRequest['action']) {
    clearTimeout(answerTimer)

    answerTimer = setTimeout(() => {
      isUnanswered.value = true
    }, ANSWER_TIMEOUT)

    if (hasExtensionSynchronization()) {
      requestMessage.send({ action })
    }
  }

  function receiveStatus(status: TallyStatus) {
    clearTimeout(answerTimer)

    isUnanswered.value = false

    if (status.recording) {
      readRecording(status.recording)
    } else if (isRunning.value) {
      endedAt.value = Date.now()
    }
  }

  function readRecording(recording: TallyRecording) {
    const isContinued = recording.startedAt === startedAt.value && recording.updates.length >= updateCount

    characters.value = recording.updates.slice(isContinued ? updateCount : 0).reduce(addUpdate, isContinued ? characters.value : [])

    startedAt.value = recording.startedAt
    endedAt.value = null
    updateCount = recording.updates.length
  }

  function start() {
    request('start')
  }

  function end() {
    request('end')
  }

  useWindowMessage('sftools-tally').receive(receiveStatus)
  onMounted(() => request('read'))

  return reactive({ characters, startedAt, endedAt, isRunning, isUnanswered, start, end })
}

function addUpdate(characters: TallyCharacter[], update: TallyUpdate) {
  const previous = characters.find((character) => character.key === update.character)
  const entries = Object.assign({}, previous?.entries)

  for (const item of update.text.split('&')) {
    entries[getResponseKey(item)] = item
  }

  const player = readOwnPlayer(
    {
      url: update.url,
      text: Object.values(entries).join('&')
    },
    update.time
  )
  if (!player) return characters

  const current = readTallyState(player)

  if (!previous) {
    const added: TallyCharacter = {
      key: update.character,
      entries,
      player,
      start: current,
      current,
      changes: []
    }

    return [...characters, added]
  }

  const change = createTallyChange(previous.start, previous.current, current, update.time)

  const updated: TallyCharacter = {
    key: previous.key,
    entries,
    player,
    start: previous.start,
    current,
    changes: change ? [change, ...previous.changes] : previous.changes
  }

  return characters.map((character) => (character === previous ? updated : character))
}
