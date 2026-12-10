import { useWindowMessage } from '../../../src/utils/extension'
import { closeDial, isDialOpen, mountDial, openDial, placeDial } from './dial'
import { useExtensionMessage } from './messages'
import { loadPenguinPlace, onPenguinClick, penguin, placePenguin, setPenguinLook } from './penguin'
import { getOrigin, onSettingsChange, readSettings } from './sites'
import { onStorageChange, readStorage } from './storage'
import { type ToolList } from './types'

let isEnabled: boolean | null = null
let origin: string | null = null
let toolList: ToolList | null = null

const responseMessage = useExtensionMessage('response')

useWindowMessage('sftools-hook').receive((data) => {
  if (isEnabled === false) return

  void responseMessage.send(data)
})

// Tools kept for the selected site, without them the penguin is gray
function getKeptTools() {
  return toolList && toolList.origin === origin ? toolList.tools : null
}

const readToolsMessage = useExtensionMessage('readTools')

// A gray penguin only reads the list again, a finished read never opens the dial
onPenguinClick(() => {
  if (!isEnabled) return

  const tools = getKeptTools()
  if (!tools) {
    void readToolsMessage.send()

    return
  }

  openDial(penguin, tools)
})

function update() {
  placePenguin()
  setPenguinLook({ isVisible: !!isEnabled, isGray: !getKeptTools() })

  if (!isEnabled) {
    closeDial()
  } else if (isDialOpen()) {
    placeDial()
  }
}

async function start() {
  const settings = await readSettings()

  isEnabled = settings.enabled
  origin = getOrigin(settings)
  toolList = await readStorage('tools')

  await loadPenguinPlace()

  mountDial()
  document.body.append(penguin)

  update()
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void start())
} else {
  void start()
}

window.addEventListener('resize', update)

onSettingsChange((settings) => {
  isEnabled = settings.enabled
  origin = getOrigin(settings)

  update()
})

onStorageChange('tools', (value) => {
  toolList = value

  update()
})
