<template>
  <SFDialog :title="title" size="sm">
    <SFParagraph>{{ localize(`${props.mode}_message`) }}</SFParagraph>
    <SFTable dense class="mt-4">
      <SFTableRow v-for="row in rows" :key="row.identifier">
        <SFTableCell class="w-11">
          <img :src="row.image" alt="" class="block size-7.5 object-contain" />
        </SFTableCell>
        <SFTableCell>
          <span class="block font-bold text-white">{{ row.name }}</span>
          <span class="block text-xs text-white/50">{{ row.server }}</span>
        </SFTableCell>
        <SFTableCell align="right">
          <span class="block text-xs text-white/50">{{ localize('last_scan') }}</span>
          <span class="block">{{ row.date }}</span>
        </SFTableCell>
      </SFTableRow>
    </SFTable>

    <template #buttons>
      <SFButton block :disabled="isSubmitting" @click="emit('close', false)">
        {{ localize.global('dialog.shared.cancel') }}
      </SFButton>
      <SFButton variant="primary" block class="uppercase" :disabled="isSubmitting && 'loading'" @click="submit">
        {{ localize.global(`tables.${props.mode}`) }}
      </SFButton>
    </template>
  </SFDialog>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFDialog from '@library/SFDialog.vue'
import SFParagraph from '@library/SFParagraph.vue'
import SFTable from '@library/SFTable.vue'
import SFTableCell from '@library/SFTableCell.vue'
import SFTableRow from '@library/SFTableRow.vue'
import { formatDate } from '@utils/formatting'
import { useLocalize } from '@utils/localization'
import { getClassImageUrl, sortDescending, useSubmit } from '@utils/utils'
import { DatabaseManager, type GroupHistory, type PlayerHistory } from '~/data/database-manager'
import { countItems } from '~/pages/tables/scans'
import { useTableStore } from '~/pages/tables/table-store'

defineOptions({
  name: 'ScanLinkDialog'
})

const props = defineProps<{
  /**
   * Link ids of the guilds or players, the newest one keeps its link id when they are linked
   */
  linkIds: string[]
  /**
   * Whether the guilds or players are linked, or one linked guild or player is split again
   */
  mode: 'link' | 'unlink'
}>()

const emit = defineEmits<{
  /**
   * The dialog closed, true when the links changed
   */
  close: [changed: boolean]
}>()

const localize = useLocalize('tables.scans')
const store = useTableStore()

const histories = sortDescending(
  props.linkIds.map((linkId) => DatabaseManager.getAny(linkId) as PlayerHistory | GroupHistory),
  (history) => history.LatestTimestamp
)

const title =
  props.mode === 'link'
    ? localize('link_title', {
        items: countItems(DatabaseManager.isPlayer(histories[0].Latest.Identifier) ? 'player' : 'guild', histories.length)
      })
    : localize('unlink_title', {
        name: histories[0].Latest.Name
      })

const rows = histories.flatMap((history) =>
  Object.values(history.Links).map((link) => ({
    identifier: link.Identifier,
    name: link.Name,
    server: link.Prefix,
    image: 'Class' in history.Latest ? getClassImageUrl(history.Latest.Class) : '/res/group.png',
    date: formatDate(getLastTimestamp(history, link.Identifier), true, false)
  }))
)

const { submit, isSubmitting } = useSubmit(async function () {
  if (props.mode === 'link') {
    const target = histories[0].Latest.LinkId
    const linkIds = histories.map((history) => history.Latest.LinkId)

    await DatabaseManager.link(linkIds, target)
    await store.moveDefaultFor(
      linkIds.filter((linkId) => linkId !== target),
      target
    )
  } else {
    await DatabaseManager.unlink(props.linkIds[0])
  }

  emit('close', true)
})

function getLastTimestamp(history: PlayerHistory | GroupHistory, identifier: string) {
  let last = 0

  for (const entry of history.List) {
    if (entry.Identifier === identifier && entry.Timestamp > last) {
      last = entry.Timestamp
    }
  }

  return last
}
</script>
