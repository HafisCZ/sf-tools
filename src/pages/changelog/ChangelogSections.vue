<template>
  <div class="flex flex-col gap-2">
    <section v-for="section in sections" :key="section.key" class="flex gap-3 rounded-lg bg-surface py-3.5 pr-3.5 pl-3 sm:gap-4 sm:py-4 sm:pr-5 sm:pb-4.5 sm:pl-4">
      <span class="relative size-10 shrink-0 sm:size-12">
        <img v-if="section.icons.length === 1" :src="section.icons[0]" alt="" width="192" height="192" class="size-full object-contain" />
        <template v-else>
          <img :src="section.icons[1]" alt="" width="192" height="192" class="absolute top-0 -left-[8%] size-[60%] -rotate-10 object-contain" />
          <img :src="section.icons[2]" alt="" width="192" height="192" class="absolute top-0 -right-[8%] size-[60%] rotate-10 object-contain" />
          <img :src="section.icons[0]" alt="" width="192" height="192" class="absolute -bottom-[4%] left-[13%] size-[74%] object-contain drop-shadow-[0_2px_3px_rgb(0_0_0/0.6)]" />
        </template>
      </span>
      <div class="min-w-0 flex-1">
        <SFHeading level="5" class="text-[17px]! leading-6">{{ section.name }}</SFHeading>
        <div v-if="typeof section.content === 'string'" class="rich-text mt-1.5 flex flex-col gap-2.5 text-[14.5px] leading-[22px] text-white/85">
          <p v-for="(paragraph, index) in section.content.trim().split(/\n\s*\n/)" :key="index" v-html="paragraph" />
        </div>
        <ul v-else class="rich-text mt-1.5 flex flex-col gap-1.5 text-[14.5px] leading-[22px] text-white/85">
          <li v-for="(entry, index) in section.content" :key="index" class="relative pl-[15px] before:absolute before:top-[9px] before:left-0 before:size-[5px] before:rounded-full before:bg-white/35" v-html="entry" />
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import { SECTIONS, type ChangelogRelease, type ChangelogSectionKey } from '~/core/changelog'

defineOptions({
  name: 'ChangelogSections'
})

const props = defineProps<{
  /**
   * Release whose sections are shown
   */
  release: ChangelogRelease
}>()

const sections = computed(() =>
  (Object.keys(props.release) as ChangelogSectionKey[]).map((key) => ({
    key,
    name: SECTIONS[key].name,
    icons: SECTIONS[key].icons,
    content: props.release[key] ?? []
  }))
)
</script>
