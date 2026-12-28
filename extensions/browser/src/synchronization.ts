import { useWindowMessage, type GameData, type TallyStatus } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'
import { isShortcut } from './sites'

const pageMessage = useWindowMessage('sftools-extension')
const readMessage = useExtensionMessage('read')

function forward(data: GameData | null | undefined) {
  if (data) {
    pageMessage.send(data)
  }
}

useWindowMessage('sftools-page').receive(() => {
  void readMessage.send().then(forward)
})

useExtensionMessage('game').receive(forward)

const pageTallyMessage = useWindowMessage('sftools-tally')
const tallyRequestMessage = useExtensionMessage('tally-request')

function forwardTally(status: TallyStatus | null | undefined) {
  if (status) {
    pageTallyMessage.send(status)
  }
}

useWindowMessage('sftools-tally-request').receive((request) => {
  void tallyRequestMessage.send(request).then(forwardTally)
})

useExtensionMessage('tally').receive(forwardTally)

const toggleMessage = useExtensionMessage('toggle')

if (window !== window.top) {
  window.addEventListener(
    'keydown',
    function (event) {
      if (isShortcut(event) && !event.repeat) {
        void toggleMessage.send()
      }
    },
    true
  )
}
