<template>
  <Teleport to="body">
    <SFDropdownMenu v-if="target" :items="items" :anchor="target.anchor" float="right" position="bottom" @close="target = null" />
  </Teleport>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import SFDropdownMenu from '@library/SFDropdownMenu.vue'
import { type DropdownItem } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { type Rectangle } from '@utils/position'
import { useSuccessToast } from '@utils/toasts'
import { copyJson } from '@utils/utils'
import { type PlayerModel } from '~/core/models/player'
import { ModelUtils } from '~/core/models/utils'
import { DatabaseManager } from '~/data/database-manager'
import { type RawEntity } from '~/data/types'
import { getScanSearch } from '~/pages/tables/scans'
import { getGuildSimulatorData } from '~/pages/tables/sources'

type MenuTarget = {
  entity: RawEntity
  anchor: Rectangle
}

defineOptions({
  name: 'EntityMenu'
})

const props = defineProps<{
  /**
   * Whether the copy for simulator entries are shown
   */
  showCopy?: boolean
  /**
   * Whether linked guilds and players get an Unlink entry
   */
  showUnlink?: boolean
}>()

const emit = defineEmits<{
  /**
   * Show scans was picked, with the search that finds the guild or player
   */
  'show-scans': [search: string]
  /**
   * Unlink was picked, with the link id of the guild or player
   */
  unlink: [linkId: string]
}>()

defineExpose({
  open
})

const localize = useLocalize('tables')

const target = shallowRef<MenuTarget | null>(null)

const items = computed((): DropdownItem[] => {
  const entity = target.value?.entity
  if (!entity) return []

  const scans: DropdownItem = {
    label: localize('show_scans'),
    image: 'box-archive',
    action: () => emit('show-scans', getScanSearch(entity))
  }

  const linkId = DatabaseManager.getLink(entity.identifier) as string

  if (props.showUnlink && DatabaseManager.getLinkedIdentifiers(linkId).length > 1) {
    return [
      scans,
      {
        label: localize('unlink'),
        image: 'link-slash',
        action: () => emit('unlink', linkId)
      }
    ]
  }

  if (!props.showCopy) {
    return [scans]
  }

  if (!DatabaseManager.isPlayer(entity.identifier)) {
    return [
      {
        label: localize.global('general.copy_simulator'),
        image: 'copy',
        action: () => void copyGuild(entity)
      },
      {
        type: 'divider'
      },
      scans
    ]
  }

  return [
    {
      label: localize.global('general.copy_simulator'),
      image: 'copy',
      action: () => void copyPlayer(entity, false)
    },
    {
      label: localize.global('general.copy_companions'),
      image: 'user-group',
      action: () => void copyPlayer(entity, true)
    },
    {
      type: 'divider'
    },
    scans
  ]
})

function open(entity: RawEntity, anchor: Rectangle) {
  target.value = {
    entity,
    anchor
  }
}

async function copyPlayer(entity: RawEntity, companions: boolean) {
  const player = DatabaseManager.getPlayer(DatabaseManager.getLink(entity.identifier) as string, entity.timestamp) as PlayerModel

  await copyJson(ModelUtils.toSimulatorData(player, companions))

  useSuccessToast(localize.global('general.copy'), localize('copy_player_toast.message'))
}

async function copyGuild(entity: RawEntity) {
  await copyJson(getGuildSimulatorData(DatabaseManager.getLink(entity.identifier) as string, entity.timestamp))

  useSuccessToast(localize.global('general.copy'), localize('copy_guild_toast.message'))
}
</script>
