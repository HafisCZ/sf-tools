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
            {{ localize.global('general.copy') }}
          </button>
        </div>
        <ChangelogSections :release="release" />
      </section>
    </div>
  </Page>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import { copyText } from '@utils/utils'
import { CHANGELOG, releaseToMarkdown, type ChangelogRelease } from '~/core/changelog'
import Page from '~/pages/Page.vue'
import ChangelogSections from '~/pages/changelog/ChangelogSections.vue'

defineOptions({
  name: 'ChangelogPage'
})

const localize = useLocalize('changelog')

const RELEASES = Object.entries(CHANGELOG)

async function copyRelease(release: ChangelogRelease) {
  await copyText(releaseToMarkdown(release))
}

// The browser's own jump to #version happens before the content renders
onMounted(() => {
  if (window.location.hash) {
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView()
  }
})
</script>
