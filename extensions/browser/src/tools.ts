export type Tool = {
  name: string
  url: string
  icon: string
}

export type ToolList = {
  origin: string
  // null while reading, after a failed read and for an empty list
  tools: Tool[] | null
}

export async function readToolList() {
  const stored = await chrome.storage.local.get('toolList')

  return (stored.toolList as ToolList | undefined) ?? null
}

export function onToolListChange(listener: (toolList: ToolList | null) => void) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.toolList) return

    listener((changes.toolList.newValue as ToolList | undefined) ?? null)
  })
}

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

export async function readTools(origin: string) {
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
