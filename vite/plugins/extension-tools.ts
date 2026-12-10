import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { type Plugin } from 'vite'
import { TOOLS } from '../../src/pages/index/tools.ts'

type ToolTranslation = {
  title: string
}

type Translations = {
  index: Record<string, ToolTranslation>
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

export function extensionTools(): Plugin {
  return {
    name: 'extension-tools',
    configureServer(server) {
      server.middlewares.use('/extension.json', (_request, response) => {
        response.setHeader('Content-Type', 'application/json')
        response.end(readExtensionFile())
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
