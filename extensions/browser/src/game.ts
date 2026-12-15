import { useWindowMessage } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { clearPanel, mountPanel, openPanel } from './panel'
import { loadPenguinPlace, onPenguinClick, penguin, placePenguin, setPenguinLook } from './penguin'
import { getOrigin, onSettingsChange, readSettings } from './sites'

let isEnabled: boolean | null = null
let isOverlay = true
let origin: string | null = null

const responseMessage = useExtensionMessage('response')

useWindowMessage('sftools-hook').receive((data) => {
  if (isEnabled === false) return

  void responseMessage.send(data)
})

const openMessage = useExtensionMessage('open')

onPenguinClick(() => {
  if (!isEnabled) return

  if (isOverlay && origin) {
    openPanel(penguin, origin)
  } else {
    void openMessage.send()
  }
})

function update() {
  placePenguin()

  setPenguinLook({ isVisible: !!isEnabled })
}

async function start() {
  const settings = await readSettings()

  isEnabled = settings.enabled
  isOverlay = settings.overlay

  origin = getOrigin(settings)

  await loadPenguinPlace()

  document.body.append(penguin)

  mountPanel()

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

  origin = getOrigin(settings)

  if (!isEnabled || !isOverlay || origin !== previousOrigin) {
    clearPanel()
  }

  update()
})
