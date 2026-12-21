<template>
  <SFDialog :title="title" size="sm">
    <div class="flex flex-col gap-4">
      <SFCheckbox v-model="publicOnly" :label="localize('export_public')" :description="localize('export_public_description')" />
      <SFCheckbox v-if="props.guildOption" v-model="addGuilds" :label="localize('export_guilds')" :description="localize('export_guilds_description')" />
    </div>

    <template #buttons>
      <SFButton block @click="emit('close', false)">
        {{ localize.global('dialog.shared.cancel') }}
      </SFButton>
      <SFButton variant="primary" block class="uppercase" @click="exportFile">
        {{ localize.global('general.export') }}
      </SFButton>
    </template>
  </SFDialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFCheckbox from '@library/SFCheckbox.vue'
import SFDialog from '@library/SFDialog.vue'
import { useLocalize } from '@utils/localization'
import { Exporter } from '~/core/exporter'
import { ModelUtils } from '~/core/models/utils'
import { DatabaseManager } from '~/data/database-manager'
import { type RawGroup, type RawPlayer } from '~/data/types'

defineOptions({
  name: 'ScanExportDialog'
})

const props = defineProps<{
  /**
   * Count shown in the title, like "3 scans"
   */
  items: string
  /**
   * Players in the file
   */
  players: RawPlayer[]
  /**
   * Guilds in the file
   */
  groups: RawGroup[]
  /**
   * Offers to add the guild of every player from the same scan
   */
  guildOption?: boolean
}>()

const emit = defineEmits<{
  /**
   * The dialog closed, true when the file was downloaded
   */
  close: [exported: boolean]
}>()

const localize = useLocalize('tables.scans')

const title = localize('export_title', {
  items: props.items
})

const publicOnly = ref(false)
const addGuilds = ref(true)

function exportFile() {
  const groups = props.guildOption && addGuilds.value ? DatabaseManager.relatedGroupData(props.players, props.groups) : props.groups

  Exporter.json(
    {
      players: publicOnly.value ? props.players.map(toPublicPlayer) : props.players,
      groups: publicOnly.value ? groups.map(toPublicGroup) : groups
    },
    `files_${Exporter.time}`
  )

  emit('close', true)
}

function toPublicPlayer(player: RawPlayer) {
  return player.own ? ModelUtils.toOtherPlayer(player) : player
}

function toPublicGroup(group: RawGroup) {
  return group.own ? ModelUtils.toOtherGroup(group) : group
}
</script>
