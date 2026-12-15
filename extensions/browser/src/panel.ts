const host = document.createElement('div')
const root = host.attachShadow({ mode: 'closed' })
const style = document.createElement('style')
const shade = document.createElement('div')
const panel = document.createElement('div')
const waiting = document.createElement('img')
const closeButton = document.createElement('button')

let frame: HTMLIFrameElement | null = null
let anchor: HTMLElement | null = null
let previousFocus: Element | null = null

host.popover = 'manual'
host.style.cssText = 'visibility: hidden; position: fixed; inset: 0; width: auto; height: auto; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: transparent; overflow: visible;'

style.textContent = `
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

  button {
    position: fixed;
    top: 0;
    right: 0;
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

waiting.className = 'waiting'
waiting.src = chrome.runtime.getURL('icon.png')
waiting.alt = ''
waiting.draggable = false

const closeIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
const closePath = document.createElementNS('http://www.w3.org/2000/svg', 'path')

closeIcon.setAttribute('viewBox', '0 0 10 10')
closeIcon.setAttribute('aria-hidden', 'true')
closePath.setAttribute('d', 'M1 1l8 8M9 1l-8 8')
closeIcon.append(closePath)

closeButton.type = 'button'
closeButton.setAttribute('aria-label', 'Close')
closeButton.append(closeIcon)
closeButton.addEventListener('click', closePanel)

panel.append(waiting)
root.append(style, shade, panel, closeButton)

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

export function mountPanel() {
  document.body.append(host)

  host.showPopover()
}

export function isPanelOpen() {
  return host.style.visibility === 'visible'
}

export function openPanel(element: HTMLElement, origin: string) {
  if (isPanelOpen()) return

  previousFocus = document.activeElement

  anchor = element
  anchor.style.visibility = 'hidden'

  frame ??= createFrame(origin)

  host.style.visibility = 'visible'

  frame.contentWindow?.focus()
}

export function closePanel() {
  if (!isPanelOpen()) return

  host.style.visibility = 'hidden'

  if (anchor) {
    anchor.style.visibility = ''
  }

  if (previousFocus instanceof HTMLElement) {
    previousFocus.focus()
  } else {
    frame?.blur()
  }
}

export function clearPanel() {
  closePanel()

  frame?.remove()
  frame = null

  waiting.style.display = ''
}
