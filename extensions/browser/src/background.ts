import './games'
import './tally'
import { useExtensionMessage } from './messages'
import { findSynchronizationTabs, getSynchronizationOrigin } from './sites'

useExtensionMessage('open').receive(() => {
  void openSite()
})

async function openSite() {
  const origin = await getSynchronizationOrigin()
  if (!origin) return

  const tabs = await findSynchronizationTabs(origin)
  const tab = tabs.sort((first, second) => (second.lastAccessed ?? 0) - (first.lastAccessed ?? 0))[0]

  if (tab?.id !== undefined) {
    await chrome.tabs.update(tab.id, { active: true })
    await chrome.windows.update(tab.windowId, { focused: true })
  } else {
    await chrome.tabs.create({ url: `${origin}/index.html?sync` })
  }
}
