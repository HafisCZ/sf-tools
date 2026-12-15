<template>
  <SFTooltip v-if="!props.synchronization.isActive" :content="localize('sync_on')">
    <SFButton variant="ghost" icon class="group min-h-9.5 min-w-9.5" :aria-label="localize('sync_on')" @click="props.synchronization.turnOn">
      <SFIcon name="power-off" class="text-muted group-hover:text-body" />
    </SFButton>
  </SFTooltip>
  <div v-else class="flex items-center">
    <component :is="isPausable ? SFTooltip : 'div'" :content="isPausable ? localize(props.synchronization.isPaused ? 'sync_resume' : 'sync_pause') : undefined">
      <component
        :is="isPausable ? 'button' : 'span'"
        :type="isPausable ? 'button' : undefined"
        class="group inline-flex min-h-9.5 items-center gap-2 rounded-md border border-transparent py-2 pr-2.5 pl-4 leading-5 font-bold text-body"
        :class="{ 'cursor-pointer transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent': isPausable }"
        @click="isPausable && props.synchronization.togglePause()"
      >
        <template v-if="props.synchronization.player">
          <span class="size-[29px] shrink-0 overflow-hidden rounded bg-[#0c1a20] bg-[radial-gradient(closest-side,rgb(5_121_160/0.9),rgb(5_121_160/0))]">
            <CharacterRenderer :data="props.synchronization.player" />
          </span>
          <span class="max-w-40 truncate">{{ props.synchronization.player.Name }}</span>
          <span class="text-xs text-[#7fc8e0] uppercase">{{ formatWorldName(props.synchronization.player.Data.prefix) }}</span>
          <span v-if="isPausable" class="ml-2 flex w-3.5 justify-center">
            <SFIcon v-if="props.synchronization.isPaused" name="pause" class="text-accent" />
            <SFIcon v-else name="play" class="text-xs text-faint transition group-hover:text-body" />
          </span>
        </template>
        <template v-else>
          <span class="flex size-[29px] shrink-0 items-center justify-center">
            <SFIcon name="spinner" class="animate-spin text-lg" />
          </span>
          <span class="text-muted">{{ localize('sync_waiting') }}</span>
        </template>
      </component>
    </component>
    <SFTooltip :content="localize('sync_off')">
      <SFButton variant="ghost" icon class="group min-h-9.5 min-w-9.5" :aria-label="localize('sync_off')" @click="props.synchronization.turnOff">
        <SFIcon name="xmark" class="text-muted group-hover:text-body" />
      </SFButton>
    </SFTooltip>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { type GameSynchronization } from '@utils/synchronization'
import CharacterRenderer from '~/components/CharacterRenderer.vue'

defineOptions({
  name: 'CharacterSynchronization'
})

const props = withDefaults(
  defineProps<{
    /**
     * Synchronization of the page, its character is shown here
     */
    synchronization: GameSynchronization
    /**
     * Shows the play or pause icon and lets a click on the character pause and resume
     */
    pausable?: boolean
  }>(),
  {
    pausable: true
  }
)

const localize = useLocalize('dungeons')

const isPausable = computed(() => props.synchronization.player !== null && props.pausable)
</script>
