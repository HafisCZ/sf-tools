import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Plugin } from 'vite'
import { TOOLS } from '../../src/pages/index/tools.ts'

type ToolTranslation = {
  title: string
}

type Translations = {
  index: Record<string, ToolTranslation>
}

type ReleaseFile = {
  sha256: string
  size: number
}

function readExtensionFile() {
  const translations = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../js/lang/en.json', import.meta.url)), 'utf8')) as Translations

  const tools = TOOLS.filter((tool) => tool.synchronization).map((tool) => ({
    name: translations.index[tool.key].title,
    href: tool.href,
    icon: `/res/tools/${tool.key}.webp`
  }))

  return JSON.stringify({ tools })
}

const STEAM_DIRECTORY = fileURLToPath(new URL('../../extensions/steam/', import.meta.url))
const STEAM_FILES = ['sftools.dll', 'sftools.exe']

// The local debug build of the Steam extension and launcher with its release.json, null without the build
function readSteamRelease() {
  const directory = path.join(STEAM_DIRECTORY, 'target/x86_64-pc-windows-gnu/debug')
  if (!STEAM_FILES.every((name) => fs.existsSync(path.join(directory, name)))) return null

  const version = /^version = "([^"]+)"/m.exec(fs.readFileSync(path.join(STEAM_DIRECTORY, 'Cargo.toml'), 'utf8'))?.[1]
  if (!version) return null

  const files = new Map<string, Uint8Array>()
  const listed: Record<string, ReleaseFile> = {}

  for (const name of STEAM_FILES) {
    const bytes = fs.readFileSync(path.join(directory, name))

    files.set(name, bytes)

    listed[name] = {
      sha256: createHash('sha256').update(bytes).digest('hex'),
      size: bytes.length
    }
  }

  files.set('release.json', Buffer.from(JSON.stringify({ version, files: listed })))

  return files
}

export function extensionTools(): Plugin {
  return {
    name: 'extension-tools',
    configureServer(server) {
      server.middlewares.use('/extension.json', (_request, response) => {
        response.setHeader('Content-Type', 'application/json')
        response.end(readExtensionFile())
      })

      // For debug launchers, the real Steam releases are on GitHub
      server.middlewares.use('/steam/', (request, response, next) => {
        const name = (request.url ?? '').split('?')[0].replace(/^\//, '')
        const file = readSteamRelease()?.get(name)
        if (!file) {
          next()

          return
        }

        response.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'application/octet-stream')
        response.end(file)
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'extension.json',
        source: readExtensionFile()
      })
    }
  }
}
