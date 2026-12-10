import { getSynchronizationOrigin } from './sites'
import { readStorage, writeStorage } from './storage'
import { type Tool } from './types'

type ListedTool = {
  name: string
  href: string
  icon: string
}

function isListedTool(value: unknown): value is ListedTool {
  return typeof value === 'object' && value !== null && 'name' in value && 'href' in value && 'icon' in value && typeof value.name === 'string' && typeof value.href === 'string' && typeof value.icon === 'string'
}

async function readPicture(url: URL) {
  const response = await fetch(url)
  const blob = await response.blob()
  if (!response.ok || !blob.type.startsWith('image/')) return null

  return new Promise<string | null>((resolve) => {
    const reader = new FileReader()

    reader.addEventListener('load', () => resolve(typeof reader.result === 'string' ? reader.result : null))
    reader.addEventListener('error', () => resolve(null))

    reader.readAsDataURL(blob)
  })
}

async function readTool(origin: string, entry: ListedTool): Promise<Tool | null> {
  const url = new URL(entry.href, origin)
  const iconUrl = new URL(entry.icon, origin)

  // The list may only lead back to the site it came from
  if (url.origin !== origin || iconUrl.origin !== origin) return null

  const icon = await readPicture(iconUrl)

  return icon ? { name: entry.name, url: url.href, icon } : null
}

async function readTools(origin: string) {
  try {
    const response = await fetch(`${origin}/extension.json`)
    if (!response.ok) return null

    const file: unknown = await response.json()
    if (typeof file !== 'object' || file === null || !('tools' in file) || !Array.isArray(file.tools)) return null

    const tools = await Promise.all(file.tools.filter(isListedTool).map((entry) => readTool(origin, entry)))

    return tools.filter((tool) => tool !== null)
  } catch {
    return null
  }
}

let readingOrigin: string | null = null

// Reads the list when none is kept for the site, always when forced
export async function updateToolList(isForced: boolean) {
  const origin = await getSynchronizationOrigin()
  if (!origin || readingOrigin === origin) return

  const kept = await readStorage('tools')
  if (!isForced && kept?.origin === origin && kept.tools) return

  readingOrigin = origin

  await writeStorage('tools', { origin, tools: null })

  const tools = await readTools(origin)

  if (readingOrigin === origin) {
    readingOrigin = null
  }

  // The site may have changed while reading
  if ((await getSynchronizationOrigin()) !== origin) return

  await writeStorage('tools', { origin, tools: tools?.length ? tools : null })
}
