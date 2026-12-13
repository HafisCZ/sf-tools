<template>
  <section class="flex flex-col items-center gap-7 pt-10" :aria-labelledby="titleId">
    <div class="pointer-events-none absolute inset-x-0 top-0 h-160 overflow-hidden">
      <img src="/res/backgrounds/registration.webp" alt="" class="size-full object-cover object-[center_45%]" />
      <div class="absolute inset-0 bg-linear-to-b from-page/55 via-page/60 to-page" />
    </div>
    <SFHeading :id="titleId" level="1" class="relative text-center text-shadow-[0_3px_0_rgb(0_0_0/0.55)]">{{ props.title }}</SFHeading>
    <ul class="relative grid w-full grid-cols-[repeat(auto-fill,192px)] justify-center gap-3">
      <li class="w-48 shrink-0">
        <button type="button" class="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded border border-line bg-black/50 font-bold text-body outline-none hover:border-accent focus-visible:border-accent" @click="props.selector.importEndpoint">
          <span class="flex h-10 items-center">
            <img src="/res/endpoint/account.webp" alt="" class="h-7.5 opacity-90" />
          </span>
          {{ localize('login') }}
        </button>
      </li>
      <li class="w-48 shrink-0">
        <button type="button" class="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded border border-line bg-black/50 font-bold text-body outline-none hover:border-accent focus-visible:border-accent" @click="props.selector.importFiles">
          <span class="flex h-10 items-center">
            <SFIcon name="upload" class="text-3xl" />
          </span>
          {{ localize('import') }}
        </button>
      </li>
      <li v-for="entry in entries" :key="entry.LinkId" class="w-48 shrink-0">
        <slot :entry="entry" />
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts" generic="TEntry extends PlayerModel | GroupModel">
import { computed, onMounted, useId } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import SFIcon from '@library/SFIcon.vue'
import { useLocalize } from '@utils/localization'
import { type GroupModel } from '~/core/models/group'
import { type PlayerModel } from '~/core/models/player'
import { type Selector } from './selector'

defineOptions({
  name: 'SelectorScreen'
})

const props = defineProps<{
  /**
   * Loads, imports and holds the entries
   */
  selector: Selector<TEntry>
  /**
   * Heading above the tiles
   */
  title: string
}>()

defineSlots<{
  /**
   * Tile of one entry
   */
  default(props: { entry: TEntry }): unknown
}>()

const localize = useLocalize('integration')

const titleId = useId()

const entries = computed(() => props.selector.entries.value)

onMounted(() => {
  void props.selector.load()
})
</script>
