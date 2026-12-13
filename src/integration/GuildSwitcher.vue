<template>
  <SelectorMenu :selector="guildSelector" :entry="props.group" :title="localize('choose_guild')" :search-label="localize('search_guild')" guild @select="emit('select', $event)">
    <template #icon>
      <span class="size-[29px] overflow-hidden rounded bg-[#0c1a20] bg-[radial-gradient(closest-side,rgb(5_121_160/0.9),rgb(5_121_160/0))]">
        <img src="/res/group.png" alt="" class="size-full object-contain p-0.5" />
      </span>
    </template>
  </SelectorMenu>
</template>

<script setup lang="ts">
import { useLocalize } from '@utils/localization'
import { type GroupModel } from '~/core/models/group'
import { guildSelector } from './selector'
import SelectorMenu from './SelectorMenu.vue'

defineOptions({
  name: 'GuildSwitcher'
})

const props = defineProps<{
  /**
   * Guild the page shows
   */
  group: GroupModel
}>()

const emit = defineEmits<{
  /**
   * A saved guild was picked, also the one already shown
   */
  select: [group: GroupModel]
}>()

const localize = useLocalize('integration')
</script>
