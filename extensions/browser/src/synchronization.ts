import { useWindowMessage, type GameData } from '../../../src/utils/extension'
import { useExtensionMessage } from './messages'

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
