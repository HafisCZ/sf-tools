<template>
  <TableWorkspace v-model:table="table" type="guild" :identifier="props.identifier" :data="data" @open="emit('open', $event)">
    <div class="px-6" :style="{ maxWidth: '1600px', marginInline: 'auto' }">
      <div class="flex h-9.5 items-center gap-3">
        <div class="flex min-w-0 flex-col">
          <SFHeading level="3" class="truncate leading-tight">{{ name }}</SFHeading>
          <span class="truncate text-xs text-muted">{{ prefix }}</span>
        </div>
        <ScanSelects v-if="timestampOptions.length > 0" v-model:timestamp="source.timestamp" v-model:reference="source.reference" :options="timestampOptions" class="ml-auto" @change="load" />
      </div>
    </div>
  </TableWorkspace>
</template>

<script setup lang="ts">
import { computed, reactive, shallowRef } from 'vue'
import SFHeading from '@library/SFHeading.vue'
import { isSelectable } from '@utils/components'
import { DatabaseManager } from '~/data/database-manager'
import ScanSelects from '~/pages/tables/components/ScanSelects.vue'
import TableWorkspace from '~/pages/tables/components/TableWorkspace.vue'
import { createEntries, getTimestampOptions, type TableSource } from '~/pages/tables/sources'
import { type TableArray, type TableEntry } from '~/script/table'

defineOptions({
  name: 'EntityView'
})

const props = defineProps<{
  /**
   * Identifier of the guild
   */
  identifier: string
}>()

const emit = defineEmits<{
  /**
   * A row was clicked
   */
  open: [entry: TableEntry]
}>()

const table = defineModel<string | null>('table', { required: true })

const latest = computed(() => DatabaseManager.getGroup(props.identifier)?.Latest)

const name = computed(() => latest.value?.Name ?? props.identifier)
const prefix = computed(() => latest.value?.Prefix ?? '')

const timestampOptions = computed(() => getTimestampOptions('guild', props.identifier))

const scan = timestampOptions.value.find(isSelectable)?.value ?? 0

const source = reactive<TableSource>({
  identifier: props.identifier,
  timestamp: scan,
  reference: scan
})

const data = shallowRef<TableArray>()

load()

function load() {
  data.value = createEntries('guild', source)
}
</script>
