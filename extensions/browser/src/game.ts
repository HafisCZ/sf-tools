import { useWindowMessage } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { clearPanel, closePanel, isPanelOpen, loadPanel, mountPanel, openPanel, placePanel } from './panel'
import { loadPenguinPlace, onPenguinClick, penguin, placePenguin, setPenguinLook } from './penguin'
import { getOrigin, onSettingsChange, readSettings } from './sites'

let isEnabled: boolean | null = null
let isOverlay = true
let isTab = true
let isTallyRunning = false
let origin: string | null = null

const responseMessage = useExtensionMessage('response')

useWindowMessage('sftools-hook').receive((data) => {
  if (isEnabled === false) return

  void responseMessage.send(data)
})

const openMessage = useExtensionMessage('open')

function open() {
  if (isOverlay && origin) {
    openPanel(penguin, origin)
  } else {
    void openMessage.send()
  }
}

onPenguinClick(() => {
  if (!isEnabled) return

  if (isPanelOpen()) {
    closePanel()
  } else {
    open()
  }
})

window.addEventListener(
  'keydown',
  function (event) {
    if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
    if (!isEnabled || !isTab || isPanelOpen()) return

    event.preventDefault()
    event.stopImmediatePropagation()

    if (!event.repeat) {
      open()
    }
  },
  true
)

function update() {
  placePenguin()

  setPenguinLook({
    isVisible: !!isEnabled,
    isTallyRunning
  })

  placePanel()
}

useExtensionMessage('tally-look').receive((look) => {
  isTallyRunning = look.isRunning

  update()
})

function isolateMouse(element: HTMLElement) {
  let isPressed = false

  window.addEventListener(
    'pointerdown',
    function (event) {
      isPressed = event.composedPath().includes(element)
    },
    true
  )

  element.addEventListener('pointerenter', function (event) {
    if (event.buttons === 0) {
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: -1, clientY: -1 }))
    }
  })

  element.addEventListener('mousemove', function (event) {
    if (event.buttons === 0 || isPressed) {
      event.stopPropagation()
    }
  })

  element.addEventListener('mouseup', function (event) {
    if (isPressed) {
      event.stopPropagation()
    }
  })
}

async function start() {
  const settings = await readSettings()

  isEnabled = settings.enabled
  isOverlay = settings.overlay
  isTab = settings.tab

  origin = getOrigin(settings)

  isTallyRunning = !!(await useExtensionMessage('tally-look-request').send())?.isRunning

  await loadPenguinPlace()
  await loadPanel()

  document.body.append(penguin)

  isolateMouse(penguin)
  isolateMouse(mountPanel())

  update()
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void start())
} else {
  void start()
}

window.addEventListener('resize', update)

onSettingsChange((settings) => {
  const previousOrigin = origin

  isEnabled = settings.enabled
  isOverlay = settings.overlay
  isTab = settings.tab

  origin = getOrigin(settings)

  if (!isEnabled || !isOverlay || origin !== previousOrigin) {
    clearPanel()
  }

  update()
})
