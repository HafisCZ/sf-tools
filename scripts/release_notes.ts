import { CHANGELOG, releaseToMarkdown } from '../src/core/changelog'

const version = process.argv[2]
const release = CHANGELOG[version]

if (!release) {
  console.error(`No changelog entry for ${version}`)
  process.exit(1)
}

console.log(releaseToMarkdown(release))
