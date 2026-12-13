<template>
  <SelectorMenu :selector="characterSelector" :entry="props.player" :label="localize('load.character')" :title="localize('choose')" :search-label="localize('search')" @select="emit('select', $event)">
    <template #icon>
      <span v-if="props.player" class="size-[29px] overflow-hidden rounded bg-[#0c1a20] bg-[radial-gradient(closest-side,rgb(5_121_160/0.9),rgb(5_121_160/0))]">
        <CharacterRenderer :data="props.player" />
      </span>
      <span v-else class="flex h-5 w-[21px] items-center justify-center">
        <img src="/res/endpoint/account.webp" alt="" class="h-5 opacity-90" />
      </span>
    </template>
  </SelectorMenu>
</template>

<script setup lang="ts">
import { useLocalize } from '@utils/localization'
import CharacterRenderer from '~/components/CharacterRenderer.vue'
import { type PlayerModel } from '~/core/models/player'
import { characterSelector } from './selector'
import SelectorMenu from './SelectorMenu.vue'

defineOptions({
  name: 'CharacterSwitcher'
})

const props = defineProps<{
  /**
   * Character the page shows, the button reads "Load character" without one
   */
  player: PlayerModel | null
}>()

const emit = defineEmits<{
  /**
   * A saved character was picked, also the one already shown
   */
  select: [player: PlayerModel]
}>()

const localize = useLocalize('integration')
</script>
