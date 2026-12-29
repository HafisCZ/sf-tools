import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { extensionTools } from './vite/plugins/extension-tools.ts'
import { canBuildEngine, rustEngine } from './vite/plugins/rust-engine.ts'

const VITE_PAGES = [
  'changelog',
  '404',
  'index',
  'calendar',
  'blacksmith',
  'request',
  'hydra',
  'idle',
  'fortress',
  'hellevator',
  'underworld',
  'raids',
  'guilds',
  'attributes',
  'simulator',
  'pets',
  'dungeons',
  'analyzer',
  'inventory',
  'stats',
  'scrapbook',
  'dungeon-break',
  'build-planner',
  'bestiary',
  'hell-raids',
  'portal',
  'guild-portal',
  'guild-activity',
  'deeds',
  'tally',
  'events',
  'rune-bonuses',
  'privacy',
  'terms',
  'tables'
]

const LEGACY_DIRECTORIES = ['js', 'res', 'vendor', 'endpoint']
const LEGACY_FILES = ['CNAME', 'sitemap.txt', 'events.json']

const ROOT_DIRECTORY = fileURLToPath(new URL('.', import.meta.url))
const LEGACY_PAGES = fs.readdirSync(ROOT_DIRECTORY).filter((file) => file.endsWith('.html') && !VITE_PAGES.includes(path.basename(file, '.html')))

const FIRST_COMMIT = '88b32f42210cb848c77b7891f6e47a0000876ed4'

// Needs the full git history, CI must not make a shallow clone
function readBuildInfo() {
  try {
    const git = (command: string) => execSync(`git ${command}`, { cwd: ROOT_DIRECTORY, encoding: 'utf8' }).trim()

    const [hash, date, message] = git('log -1 --format=%H%n%aI%n%s').split('\n')

    return {
      hash,
      version: Number(git(`rev-list --count ${FIRST_COMMIT}..HEAD`)) + 1,
      timestamp: new Date(date).getTime(),
      message
    }
  } catch (e) {
    console.warn(`Could not read the build version from git: ${String(e)}`)

    return null
  }
}

function readItemPictures() {
  const pictures: Record<string, number[]> = {}

  for (const file of fs.readdirSync(path.join(ROOT_DIRECTORY, 'res/items'))) {
    const [type, index, variant, itemClass] = path.basename(file, '.png').split('_')
    const key = `${type}_${variant}_${itemClass}`

    pictures[key] ??= []
    pictures[key].push(Number(index))
  }

  for (const indices of Object.values(pictures)) {
    indices.sort((a, b) => a - b)
  }

  return pictures
}

function legacySite(): Plugin {
  let outputDirectory = ''

  return {
    name: 'legacy-site',
    configResolved(config) {
      outputDirectory = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      // Serves legacy scripts untouched, Vite would append an inline source map to each
      server.middlewares.use((request, response, next) => {
        const url = request.url ?? ''
        if (url.includes('?') || !/\.(js|css)$/.test(url) || !LEGACY_DIRECTORIES.some((directory) => url.startsWith(`/${directory}/`))) {
          return next()
        }

        const file = path.join(ROOT_DIRECTORY, decodeURIComponent(url))
        if (!file.startsWith(ROOT_DIRECTORY) || !fs.existsSync(file)) {
          return next()
        }

        response.setHeader('Content-Type', url.endsWith('.js') ? 'text/javascript' : 'text/css')
        fs.createReadStream(file).pipe(response)
      })
    },
    writeBundle() {
      const filter = (source: string) => !path.basename(source).startsWith('.')

      for (const entry of [...LEGACY_DIRECTORIES, ...LEGACY_FILES, ...LEGACY_PAGES]) {
        fs.cpSync(path.join(ROOT_DIRECTORY, entry), path.join(outputDirectory, entry), {
          recursive: true,
          filter
        })
      }
    }
  }
}

const LEGACY_ENGINE = process.env.LEGACY_ENGINE === '1' || !canBuildEngine()

export default defineConfig({
  appType: 'mpa',
  plugins: [vue(), tailwindcss(), legacySite(), rustEngine(LEGACY_ENGINE), extensionTools()],
  define: {
    __BUILD_INFO__: JSON.stringify(readBuildInfo()),
    __BUILD_ENVIRONMENT__: JSON.stringify(process.env.NETLIFY === 'true' ? 'beta' : 'production'),
    __ITEM_PICTURES__: JSON.stringify(readItemPictures()),
    __LEGACY_ENGINE__: JSON.stringify(LEGACY_ENGINE)
  },
  resolve: {
    alias: {
      '@library': path.join(ROOT_DIRECTORY, 'src/library'),
      '@utils': path.join(ROOT_DIRECTORY, 'src/utils'),
      '~': path.join(ROOT_DIRECTORY, 'src')
    }
  },
  server: {
    watch: {
      // WSL gets no file events under /mnt
      usePolling: process.env.WATCH_POLLING === '1',
      ignored: ['**/res/**', path.join(ROOT_DIRECTORY, 'endpoint/**'), '**/vendor/**', '**/dist/**', '**/engine/target/**', '**/extensions/steam/target/**']
    }
  },
  optimizeDeps: {
    entries: VITE_PAGES.map((page) => `${page}.html`)
  },
  worker: {
    rolldownOptions: {
      output: {
        minify: false,
        keepNames: true
      }
    }
  },
  build: {
    sourcemap: true,
    rolldownOptions: {
      input: Object.fromEntries(VITE_PAGES.map((page) => [page, path.join(ROOT_DIRECTORY, `${page}.html`)])),
      output: {
        keepNames: true
      }
    }
  }
})
