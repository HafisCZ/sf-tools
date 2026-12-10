import { useExtensionMessage } from './messages'
import { type Tool } from './types'

const openMessage = useExtensionMessage('open')

const host = document.createElement('div')
const root = host.attachShadow({ mode: 'closed' })
const style = document.createElement('style')
const closeButton = document.createElement('button')
const list = document.createElement('div')
const labelFont = document.createElement('style')

// The element the dial opens from, hidden while the dial takes its place
let anchor: HTMLElement | null = null
let buttons: HTMLButtonElement[] = []

host.style.cssText = 'display: none; position: fixed; top: 0; left: 0; z-index: 2147483647;'

style.textContent = `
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

labelFont.textContent = `@font-face { font-family: 'SFTools Lato'; font-weight: 700; src: url('${chrome.runtime.getURL('res/fonts/Lato-Bold.woff2')}') format('woff2'); }`

const closeIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
const closePath = document.createElementNS('http://www.w3.org/2000/svg', 'path')

closeIcon.setAttribute('viewBox', '0 0 10 10')
closeIcon.setAttribute('aria-hidden', 'true')
closePath.setAttribute('d', 'M1 1l8 8M9 1l-8 8')
closeIcon.append(closePath)

closeButton.type = 'button'
closeButton.setAttribute('aria-label', 'Close')
closeButton.append(closeIcon)
closeButton.addEventListener('click', closeDial)

root.append(style, closeButton, list)

function createButton(tool: Tool) {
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

export function mountDial() {
  document.head.append(labelFont)
  document.body.append(host)
}

export function isDialOpen() {
  return host.style.display !== 'none'
}

export function openDial(element: HTMLElement, tools: Tool[]) {
  anchor = element
  buttons = tools.map(createButton)
  list.replaceChildren(...buttons)

  host.style.display = 'block'
  anchor.style.visibility = 'hidden'

  placeDial()
}

export function closeDial() {
  if (!isDialOpen()) return

  host.style.display = 'none'

  if (anchor) {
    anchor.style.visibility = ''
  }
}

// Buttons stack away from the nearer top or bottom edge, names sit on the side away from the nearer edge
export function placeDial() {
  if (!anchor) return

  const size = 44
  const step = 52

  const rect = anchor.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const direction = y < window.innerHeight / 2 ? 1 : -1

  closeButton.style.left = `${x - size / 2}px`
  closeButton.style.top = `${y - size / 2}px`

  buttons.forEach((button, index) => {
    button.style.left = `${x - size / 2}px`
    button.style.top = `${y + direction * step * (index + 1) - size / 2}px`
  })

  list.classList.toggle('right', x < window.innerWidth / 2)
}

// A press anywhere outside the dial closes it, the anchor is hidden while it is open
window.addEventListener(
  'pointerdown',
  (event) => {
    if (event.target !== host) {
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
