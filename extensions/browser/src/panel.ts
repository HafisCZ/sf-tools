import { readStorage, writeStorage } from './storage'
import { type PanelState, type Place, type Size } from './types'

const BAR_HEIGHT = 36
const MIN_WIDTH = 320
const MIN_HEIGHT = 240

const CLOSE_PATH = 'M1 1l8 8M9 1l-8 8'
const SHRINK_PATH = 'M9 1L6 4M6 1.5V4h2.5M1 9l3-3M1.5 6H4v2.5'
const ENLARGE_PATH = 'M6 4l3-3M6.5 1H9v2.5M4 6L1 9M1 6.5V9h2.5'

const host = document.createElement('div')
const root = host.attachShadow({ mode: 'closed' })
const style = document.createElement('style')
const shade = document.createElement('div')
const panel = document.createElement('div')
const bar = document.createElement('div')
const resizer = document.createElement('div')
const waiting = document.createElement('img')
const corner = document.createElement('div')

let frame: HTMLIFrameElement | null = null
let anchor: HTMLElement | null = null
let previousFocus: Element | null = null

let state: PanelState = {
  popup: false,
  position: null,
  popupSize: {
    width: 420,
    height: 640
  }
}

let gesture: {
  x: number
  y: number
  position: Place
  size: Size
} | null = null

host.popover = 'manual'
host.style.cssText = 'visibility: hidden; position: fixed; inset: 0; width: auto; height: auto; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: transparent; overflow: visible;'

style.textContent = `
  :host(.popup) {
    pointer-events: none;
  }

  .shade {
    position: fixed;
    inset: 0;
    background: rgb(0 0 0 / 0.55);
  }

  .panel {
    position: fixed;
    inset: 40px;
    overflow: hidden;
    background: #141414;
    box-shadow: 0 16px 48px rgb(0 0 0 / 0.6);
    pointer-events: auto;
  }

  .waiting {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 100px;
    margin: -50px 0 0 -50px;
    opacity: 0.65;
    animation: spin 1.2s linear infinite;
  }

  iframe {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    visibility: hidden;
  }

  iframe.loaded {
    visibility: inherit;
  }

  .corner {
    position: fixed;
    top: 0;
    right: 0;
    display: flex;
    gap: 8px;
  }

  .bar {
    display: none;
    gap: 8px;
    justify-content: flex-end;
    height: ${BAR_HEIGHT}px;
    background: #1b1c1d;
    cursor: move;
    user-select: none;
    touch-action: none;
  }

  .resizer {
    position: absolute;
    right: 0;
    bottom: 0;
    z-index: 1;
    display: none;
    width: 16px;
    height: 16px;
    background: linear-gradient(135deg, transparent 50%, rgb(255 255 255 / 0.35) 50%);
    cursor: nwse-resize;
    touch-action: none;
  }

  :host(.popup) .shade,
  :host(.popup) .corner {
    display: none;
  }

  :host(.popup) .bar {
    display: flex;
  }

  :host(.popup) .resizer {
    display: block;
  }

  :host(.popup) iframe {
    top: ${BAR_HEIGHT}px;
    height: calc(100% - ${BAR_HEIGHT}px);
  }

  .moving iframe {
    pointer-events: none;
  }

  @media (hover: hover) {
    .panel:not(.entered) iframe {
      pointer-events: none;
    }
  }

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    outline: none;
  }

  .bar button {
    width: ${BAR_HEIGHT}px;
    height: ${BAR_HEIGHT}px;
  }

  button:focus-visible {
    outline: 2px solid #ffa500;
    outline-offset: -2px;
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: rgb(255 255 255 / 0.85);
    stroke-width: 1.6;
    stroke-linecap: round;
    pointer-events: none;
  }

  .bar svg {
    width: 12px;
    height: 12px;
  }

  button:hover svg,
  button:focus-visible svg {
    stroke: rgb(255 255 255);
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
`

shade.className = 'shade'
shade.addEventListener('click', closePanel)

panel.className = 'panel'
bar.className = 'bar'
resizer.className = 'resizer'
corner.className = 'corner'

waiting.className = 'waiting'
waiting.src = chrome.runtime.getURL('icon.png')
waiting.alt = ''
waiting.draggable = false

function createButton(label: string, shape: string, listener: () => void) {
  const button = document.createElement('button')
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')

  icon.setAttribute('viewBox', '0 0 10 10')
  icon.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', shape)
  icon.append(path)

  button.type = 'button'
  button.setAttribute('aria-label', label)
  button.append(icon)
  button.addEventListener('click', listener)

  return button
}

corner.append(createButton('Shrink', SHRINK_PATH, togglePopup), createButton('Close', CLOSE_PATH, closePanel))
bar.append(createButton('Enlarge', ENLARGE_PATH, togglePopup), createButton('Close', CLOSE_PATH, closePanel))
panel.append(waiting, bar, resizer)
root.append(style, shade, panel, corner)

panel.addEventListener('pointerenter', () => panel.classList.add('entered'))
panel.addEventListener('pointerleave', () => panel.classList.remove('entered'))

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max))
}

function getPositionUnderAnchor(width: number): Place {
  const rect = anchor?.getBoundingClientRect()

  return {
    top: (rect?.bottom ?? 0) + 8,
    left: (rect?.right ?? window.innerWidth) - width
  }
}

export function placePanel() {
  host.classList.toggle('popup', state.popup)

  if (!state.popup) {
    panel.style.cssText = ''
    return
  }

  const width = Math.min(state.popupSize.width, window.innerWidth)
  const height = Math.min(state.popupSize.height, window.innerHeight)
  const position = state.position ?? getPositionUnderAnchor(width)

  const top = clamp(position.top, 0, window.innerHeight - height)
  const left = clamp(position.left, 0, window.innerWidth - width)

  panel.style.cssText = `inset: ${top}px auto auto ${left}px; width: ${width}px; height: ${height}px;`
}

function startGesture(event: PointerEvent) {
  if (event.button !== 0 || event.target !== event.currentTarget) return

  const rect = panel.getBoundingClientRect()

  gesture = {
    x: event.clientX,
    y: event.clientY,
    position: {
      top: rect.top,
      left: rect.left
    },
    size: {
      width: rect.width,
      height: rect.height
    }
  }

  const element = event.currentTarget as HTMLElement

  element.setPointerCapture(event.pointerId)
  panel.classList.add('moving')
}

function finishGesture() {
  if (!gesture) return

  gesture = null

  panel.classList.remove('moving')

  void writeStorage('panel', state)
}

bar.addEventListener('pointermove', function (event) {
  if (!gesture) return

  state.position = {
    top: clamp(gesture.position.top + event.clientY - gesture.y, 0, window.innerHeight - gesture.size.height),
    left: clamp(gesture.position.left + event.clientX - gesture.x, 0, window.innerWidth - gesture.size.width)
  }

  placePanel()
})

resizer.addEventListener('pointermove', function (event) {
  if (!gesture) return

  state.position = gesture.position

  state.popupSize = {
    width: Math.max(MIN_WIDTH, Math.min(gesture.size.width + event.clientX - gesture.x, window.innerWidth - gesture.position.left)),
    height: Math.max(MIN_HEIGHT, Math.min(gesture.size.height + event.clientY - gesture.y, window.innerHeight - gesture.position.top))
  }

  placePanel()
})

for (const element of [bar, resizer]) {
  element.addEventListener('pointerdown', startGesture)
  element.addEventListener('pointerup', finishGesture)
  element.addEventListener('pointercancel', finishGesture)
}

function createFrame(origin: string) {
  const created = document.createElement('iframe')

  created.src = `${origin}/index.html?sync`
  created.title = 'SFTools'

  created.addEventListener('load', () => {
    created.classList.add('loaded')
    waiting.style.display = 'none'

    if (isPanelOpen()) {
      created.contentWindow?.focus()
    }
  })

  panel.append(created)

  return created
}

function returnFocus() {
  frame?.blur()

  if (previousFocus instanceof HTMLElement) {
    previousFocus.focus()
  }
}

window.addEventListener(
  'pointerdown',
  function (event) {
    if (isPanelOpen() && !event.composedPath().includes(host)) {
      returnFocus()
    }
  },
  true
)

export async function loadPanel() {
  state = { ...state, ...(await readStorage('panel')) }
}

export function mountPanel() {
  document.body.append(host)

  host.showPopover()

  return host
}

export function isPanelOpen() {
  return host.style.visibility === 'visible'
}

function showAnchor() {
  if (anchor) {
    anchor.style.visibility = isPanelOpen() && !state.popup ? 'hidden' : ''
  }
}

function togglePopup() {
  state.popup = !state.popup

  placePanel()
  showAnchor()

  frame?.contentWindow?.focus()

  void writeStorage('panel', state)
}

export function openPanel(element: HTMLElement, origin: string) {
  if (isPanelOpen()) return

  previousFocus = document.activeElement

  anchor = element
  frame ??= createFrame(origin)

  host.style.visibility = 'visible'

  placePanel()
  showAnchor()

  frame.contentWindow?.focus()
}

export function closePanel() {
  if (!isPanelOpen()) return

  host.style.visibility = 'hidden'

  showAnchor()
  returnFocus()
}

export function clearPanel() {
  closePanel()

  frame?.remove()
  frame = null

  waiting.style.display = ''
}
