<template>
  <SelectorScreen :selector="characterSelector" :title="localize('choose')">
    <template #default="{ entry }">
      <CharacterTile :name="entry.Name" :level="entry.Level" :character-class="entry.Class" :world="formatWorldName(entry.Data.prefix)" :portrait="entry" hoverable @click="emit('select', entry)" />
    </template>
  </SelectorScreen>
</template>

<script setup lang="ts">
import { formatWorldName } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import CharacterTile from '~/components/CharacterTile.vue'
import { type PlayerModel } from '~/core/models/player'
import { characterSelector } from './selector'
import SelectorScreen from './SelectorScreen.vue'

defineOptions({
  name: 'CharacterSelector'
})

const emit = defineEmits<{
  /**
   * A saved character was picked
   */
  select: [player: PlayerModel]
}>()

const localize = useLocalize('integration')
</script>
