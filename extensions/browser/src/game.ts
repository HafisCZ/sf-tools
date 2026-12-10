import { useWindowMessage } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { getOrigin, onSettingsChange, readSettings } from './sites'
import { onToolListChange, readToolList, type Tool, type ToolList } from './tools'

type Place = {
  top: number
  left: number
}

type DragStart = {
  x: number
  y: number
  top: number
  left: number
}

const PENGUIN_WIDTH = 36
const PENGUIN_HEIGHT = 40
const PENGUIN_EDGE = 16

let isEnabled: boolean | null = null
let origin: string | null = null
let toolList: ToolList | null = null

const responseMessage = useExtensionMessage('response')

useWindowMessage('sftools-hook').receive((data) => {
  if (isEnabled === false) return

  void responseMessage.send(data)
})

const penguin = document.createElement('img')

penguin.src = chrome.runtime.getURL('icon.png')
penguin.alt = ''
penguin.draggable = false
penguin.style.cssText = `display: none; position: fixed; z-index: 2147483647; width: ${PENGUIN_WIDTH}px; height: ${PENGUIN_HEIGHT}px; object-fit: contain; cursor: pointer; user-select: none; touch-action: none;`

let place: Place | null = null
let dragStart: DragStart | null = null
let isDragging = false

const openMessage = useExtensionMessage('open')

const dialHost = document.createElement('div')
const dialRoot = dialHost.attachShadow({ mode: 'closed' })
const dialStyle = document.createElement('style')
const dialClose = document.createElement('button')
const dialList = document.createElement('div')

dialHost.style.cssText = 'display: none; position: fixed; top: 0; left: 0; z-index: 2147483647;'

dialStyle.textContent = `
  button {
    position: fixed;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    margin: 0;
    padding: 0;
    border: 1px solid rgb(255 255 255 / 0.08);
    border-radius: 50%;
    background: rgb(27 28 29 / 0.85);
    box-shadow: 0 6px 16px rgb(0 0 0 / 0.45);
    cursor: pointer;
    outline: none;
    animation: appear 60ms ease-out;
  }

  button:hover,
  button:focus-visible {
    background: rgb(60 61 62 / 0.95);
  }

  button:focus-visible {
    outline: 2px solid #ffa500;
    outline-offset: 2px;
  }

  img {
    width: 34px;
    height: 34px;
    pointer-events: none;
  }

  svg {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: rgb(255 255 255 / 0.7);
    stroke-width: 1.6;
    stroke-linecap: round;
    pointer-events: none;
  }

  span {
    position: absolute;
    top: 50%;
    right: calc(100% + 10px);
    transform: translateY(-50%);
    padding: 4px 8px;
    background: rgb(11 12 12 / 0.9);
    border: 1px solid rgb(255 255 255 / 0.08);
    border-radius: 4px;
    color: rgb(255 255 255 / 0.9);
    font: 700 13px/17px 'SFTools Lato', sans-serif;
    white-space: nowrap;
  }

  .right span {
    right: auto;
    left: calc(100% + 10px);
  }

  @keyframes appear {
    from {
      opacity: 0;
      transform: scale(0.6);
    }
  }
`

let dialButtons: HTMLButtonElement[] = []

function createDialButton(tool: Tool) {
  const button = document.createElement('button')
  const icon = document.createElement('img')
  const label = document.createElement('span')

  button.type = 'button'

  icon.src = tool.icon
  icon.alt = ''
  icon.draggable = false

  label.textContent = tool.name

  button.append(icon, label)

  button.addEventListener('click', () => {
    closeDial()

    void openMessage.send(tool.url)
  })

  return button
}

const closeIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
const closePath = document.createElementNS('http://www.w3.org/2000/svg', 'path')

closeIcon.setAttribute('viewBox', '0 0 10 10')
closeIcon.setAttribute('aria-hidden', 'true')
closePath.setAttribute('d', 'M1 1l8 8M9 1l-8 8')
closeIcon.append(closePath)

dialClose.type = 'button'
dialClose.setAttribute('aria-label', 'Close')
dialClose.append(closeIcon)
dialClose.addEventListener('click', closeDial)

dialRoot.append(dialStyle, dialClose, dialList)

const labelFont = document.createElement('style')

labelFont.textContent = `@font-face { font-family: 'SFTools Lato'; font-weight: 700; src: url('${chrome.runtime.getURL('res/fonts/Lato-Bold.woff2')}') format('woff2'); }`

function isDialOpen() {
  return dialHost.style.display !== 'none'
}

// Tools kept for the selected site, without them the penguin is gray
function getKeptTools() {
  return toolList && toolList.origin === origin ? toolList.tools : null
}

const readToolsMessage = useExtensionMessage('readTools')

// A gray penguin only reads the list again, a finished read never opens the dial
function openDial() {
  if (!isEnabled) return

  const tools = getKeptTools()
  if (!tools) {
    void readToolsMessage.send()

    return
  }

  dialButtons = tools.map(createDialButton)
  dialList.replaceChildren(...dialButtons)

  dialHost.style.display = 'block'
  penguin.style.visibility = 'hidden'

  placeDial()
}

function closeDial() {
  dialHost.style.display = 'none'
  penguin.style.visibility = ''
}

function placeDial() {
  const size = 44
  const step = 52

  const rect = penguin.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const direction = y < window.innerHeight / 2 ? 1 : -1

  dialClose.style.left = `${x - size / 2}px`
  dialClose.style.top = `${y - size / 2}px`

  dialButtons.forEach((button, index) => {
    button.style.left = `${x - size / 2}px`
    button.style.top = `${y + direction * step * (index + 1) - size / 2}px`
  })

  dialList.classList.toggle('right', x < window.innerWidth / 2)
}

function updatePenguin() {
  const top = place?.top ?? PENGUIN_EDGE
  const left = place?.left ?? window.innerWidth - PENGUIN_WIDTH - PENGUIN_EDGE

  penguin.style.top = `${Math.max(0, Math.min(top, window.innerHeight - PENGUIN_HEIGHT))}px`
  penguin.style.left = `${Math.max(0, Math.min(left, window.innerWidth - PENGUIN_WIDTH))}px`
  penguin.style.display = isEnabled ? 'block' : 'none'
  penguin.style.filter = getKeptTools() ? '' : 'grayscale(1)'

  if (!isEnabled) {
    closeDial()
  } else if (isDialOpen()) {
    placeDial()
  }
}

async function start() {
  const stored = await chrome.storage.local.get('penguin')
  const settings = await readSettings()

  place = (stored.penguin as Place | undefined) ?? null
  isEnabled = settings.enabled
  origin = getOrigin(settings)
  toolList = await readToolList()

  document.head.append(labelFont)
  document.body.append(dialHost, penguin)

  updatePenguin()
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void start())
} else {
  void start()
}

window.addEventListener('resize', updatePenguin)

window.addEventListener(
  'pointerdown',
  (event) => {
    if (event.target !== penguin && event.target !== dialHost) {
      closeDial()
    }
  },
  true
)

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeDial()
  }
})

onSettingsChange((settings) => {
  isEnabled = settings.enabled
  origin = getOrigin(settings)

  updatePenguin()
})

onToolListChange((value) => {
  toolList = value

  updatePenguin()
})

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

  updatePenguin()
})

penguin.addEventListener('pointerup', () => {
  if (!dragStart) return

  dragStart = null

  if (isDragging) {
    void chrome.storage.local.set({ penguin: place })
  } else {
    openDial()
  }
})

penguin.addEventListener('pointercancel', () => {
  dragStart = null
})
