<template>
  <span class="inline-flex min-h-9.5 items-center gap-2 rounded-md border border-transparent px-4 py-2 leading-5 font-bold text-body">
    <template v-if="props.player">
      <span class="size-[29px] shrink-0 overflow-hidden rounded bg-[#0c1a20] bg-[radial-gradient(closest-side,rgb(5_121_160/0.9),rgb(5_121_160/0))]">
        <CharacterRenderer :data="props.player" />
      </span>
      <span class="max-w-40 truncate">{{ props.player.Name }}</span>
      <span class="text-xs text-[#7fc8e0] uppercase">{{ formatWorldName(props.player.Data.prefix) }}</span>
    </template>
    <template v-else>
      <span class="flex size-[29px] shrink-0 items-center justify-center">
        <SFIcon name="spinner" class="animate-spin text-lg" />
      </span>
      <span class="text-muted">{{ localize('sync_waiting') }}</span>
    </template>
  </span>
</template>

<script setup lang="ts">
import SFIcon from '@library/SFIcon.vue'
import { formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import CharacterRenderer from '~/components/CharacterRenderer.vue'
import { type PlayerModel } from '~/core/models/player'

defineOptions({
  name: 'CharacterSynchronization'
})

const props = defineProps<{
  /**
   * Character from the game, null until the first data arrives
   */
  player: PlayerModel | null
}>()

const localize = useLocalize('dungeons')
</script>
