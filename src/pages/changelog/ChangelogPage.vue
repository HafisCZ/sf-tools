<template>
  <Page>
    <div class="flex flex-col divide-y divide-line">
      <section v-for="[version, release] in RELEASES" :key="version" class="grid gap-3 py-6 md:grid-cols-[9rem_1fr] md:gap-8">
        <div class="flex flex-col items-start gap-2">
          <SFHeading :id="version" level="4" type="accent" class="scroll-mt-20 font-mono">
            <a :href="`#${version}`" class="hover:underline">{{ version }}</a>
          </SFHeading>
          <button type="button" class="flex cursor-pointer items-center gap-1.5 text-xs text-white/60 outline-none hover:text-white focus-visible:text-white" @click="copyRelease(release)">
            <SFIcon name="copy" />
            {{ localize.global('editor.copy') }}
          </button>
        </div>
        <SFList v-if="Array.isArray(release)" class="rich-text">
          <li v-for="(entry, index) in release" :key="index" v-html="entry" />
        </SFList>
        <div v-else class="flex flex-col gap-4">
          <div v-for="(entries, category) in release" :key="category">
            <SFHeading level="6" class="mb-2">{{ category }}</SFHeading>
            <SFList class="rich-text">
              <li v-for="(entry, index) in entries" :key="index" v-html="entry" />
            </SFList>
          </div>
        </div>
      </section>
    </div>
  </Page>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import SFList from '@library/SFList.vue'
import { useLocalize } from '@utils/localization'
import { copyText } from '@utils/utils'
import { CHANGELOG, type ChangelogRelease } from '~/core/changelog'
import Page from '~/pages/Page.vue'

defineOptions({
  name: 'ChangelogPage'
})

const localize = useLocalize('changelog')

const RELEASES = Object.entries(CHANGELOG)

function toMarkdown(entry: string) {
  const body = new DOMParser().parseFromString(entry, 'text/html').body

  for (const code of body.querySelectorAll('code')) {
    code.replaceWith(`\`${code.textContent}\``)
  }

  return `- ${body.textContent.trim()}`
}

async function copyRelease(release: ChangelogRelease) {
  let text: string

  if (Array.isArray(release)) {
    text = release.map(toMarkdown).join('\n')
  } else {
    text = Object.keys(release)
      .map((category) => `**${category}**\n\n${release[category].map(toMarkdown).join('\n')}`)
      .join('\n\n')
  }

  await copyText(text)
}

// The browser's own jump to #version happens before the content renders
onMounted(() => {
  if (window.location.hash) {
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView()
  }
})
</script>
