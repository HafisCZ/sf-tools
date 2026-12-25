<template>
  <SelectorScreen :selector="guildSelector" :title="localize('choose_guild')">
    <template #default="{ entry }">
      <GuildTile :name="entry.Name" :members="entry.MembersTotal" :world="formatWorldName(entry.Data.prefix)" :coat-of-arms="entry.Data" @click="emit('select', entry)" />
    </template>
  </SelectorScreen>
</template>

<script setup lang="ts">
import { formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import GuildTile from '~/components/GuildTile.vue'
import { type GroupModel } from '~/core/models/group'
import { guildSelector } from './selector'
import SelectorScreen from './SelectorScreen.vue'

defineOptions({
  name: 'GuildSelector'
})

const emit = defineEmits<{
  /**
   * A saved guild was picked
   */
  select: [group: GroupModel]
}>()

const localize = useLocalize('integration')
</script>
