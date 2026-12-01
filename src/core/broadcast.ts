import { randomHash } from '@utils/hash'
import { Logger } from './logger'

type BroadcastMessage = {
  event?: unknown
  token?: unknown
  data?: unknown
}

export function openForBroadcast(url: string, data: unknown) {
  const token = randomHash()

  const address = new URL(url, window.location.origin)
  address.searchParams.set('broadcast', token)

  const target = window.open(address, '_blank')

  function handleMessage(event: MessageEvent<BroadcastMessage | null>) {
    if (event.source !== target || event.data?.event !== 'sftools-ready' || event.data.token !== token) return

    Logger.log('CHANNEL', `Sending data to ${token}`)

    window.removeEventListener('message', handleMessage)

    target?.postMessage({ event: 'sftools-data', token, data }, window.location.origin)
  }

  window.addEventListener('message', handleMessage)
}

export function receiveBroadcast(onData: (data: unknown) => void) {
  const params = new URLSearchParams(window.location.search)
  const token = params.get('broadcast')
  if (token === null) return

  const source = (window.opener ?? (window.parent === window ? null : window.parent)) as Window | null
  if (source === null) return

  function handleMessage(event: MessageEvent<BroadcastMessage | null>) {
    if (event.source !== source || event.data?.event !== 'sftools-data' || event.data.token !== token) return

    Logger.log('CHANNEL', `Received data from ${token}`)

    window.removeEventListener('message', handleMessage)

    onData(event.data.data)
  }

  window.addEventListener('message', handleMessage)

  source.postMessage({ event: 'sftools-ready', token }, '*')

  params.delete('broadcast')

  window.history.replaceState({}, document.title, `${window.location.origin}${window.location.pathname}?${params.toString().replace(/=&/g, '&').replace(/=$/, '')}`)
}
