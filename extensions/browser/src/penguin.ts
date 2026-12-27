import { readStorage, writeStorage } from './storage'
import { type Place } from './types'

type DragStart = {
  x: number
  y: number
  top: number
  left: number
}

type PenguinLook = {
  isVisible: boolean
  isTallyRunning: boolean
}

const PENGUIN_WIDTH = 36
const PENGUIN_HEIGHT = 40
const PENGUIN_EDGE = 16

let place: Place | null = null
let dragStart: DragStart | null = null
let isDragging = false
let clickListener: (() => void) | null = null

export const penguin = document.createElement('div')

penguin.style.cssText = `display: none; position: fixed; z-index: 2147483647; width: ${PENGUIN_WIDTH}px; height: ${PENGUIN_HEIGHT}px; cursor: pointer; user-select: none; touch-action: none;`

function createPicture(file: string, style: string) {
  const picture = document.createElement('img')

  picture.src = chrome.runtime.getURL(file)
  picture.alt = ''
  picture.draggable = false
  picture.style.cssText = `position: absolute; object-fit: contain; pointer-events: none; ${style}`

  return picture
}

const tallyPicture = createPicture('tally.png', 'right: -8px; bottom: -6px; width: 24px; height: 24px;')

penguin.append(createPicture('icon.png', 'inset: 0; width: 100%; height: 100%;'), tallyPicture)

export async function loadPenguinPlace() {
  place = await readStorage('penguin')
}

// On its saved spot inside the window, top right corner when nothing is saved
export function placePenguin() {
  const top = place?.top ?? PENGUIN_EDGE
  const left = place?.left ?? window.innerWidth - PENGUIN_WIDTH - PENGUIN_EDGE

  penguin.style.top = `${Math.max(0, Math.min(top, window.innerHeight - PENGUIN_HEIGHT))}px`
  penguin.style.left = `${Math.max(0, Math.min(left, window.innerWidth - PENGUIN_WIDTH))}px`
}

export function setPenguinLook(look: PenguinLook) {
  penguin.style.display = look.isVisible ? 'block' : 'none'
  tallyPicture.style.display = look.isTallyRunning ? 'block' : 'none'
}

// A press that did not drag the penguin
export function onPenguinClick(listener: () => void) {
  clickListener = listener
}

penguin.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return

  const rect = penguin.getBoundingClientRect()

  dragStart = { x: event.clientX, y: event.clientY, top: rect.top, left: rect.left }
  isDragging = false

  penguin.setPointerCapture(event.pointerId)
})

penguin.addEventListener('pointermove', (event) => {
  if (!dragStart) return

  const x = event.clientX - dragStart.x
  const y = event.clientY - dragStart.y

  if (!isDragging && Math.hypot(x, y) < 4) return

  isDragging = true

  place = {
    top: Math.max(0, Math.min(dragStart.top + y, window.innerHeight - PENGUIN_HEIGHT)),
    left: Math.max(0, Math.min(dragStart.left + x, window.innerWidth - PENGUIN_WIDTH))
  }

  placePenguin()
})

penguin.addEventListener('pointerup', () => {
  if (!dragStart) return

  dragStart = null

  if (!isDragging) {
    clickListener?.()
  } else if (place) {
    void writeStorage('penguin', place)
  }
})

penguin.addEventListener('pointercancel', () => {
  dragStart = null
})
