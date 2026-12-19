<template>
  <SettingsRow :label="localize('shows')">
    <SFSelect v-model="kind" size="sm" :options="kindOptions" :aria-label="localize('shows')" />
  </SettingsRow>
  <SettingsRow v-if="content.kind === 'text'" :label="localize('text')">
    <ValueOrExpression v-model="text" :label="localize('text')" :accepts="['any']" :scope="props.scope" :editor="props.editor">
      <SFInput v-model="textValue" size="sm" :aria-label="localize('text')" />
    </ValueOrExpression>
  </SettingsRow>
  <template v-else-if="content.kind === 'image'">
    <SettingsRow :label="localize('link')">
      <ValueOrExpression v-model="image" :label="localize('link')" :accepts="['text']" :scope="props.scope" :editor="props.editor">
        <SFInput v-model="link" size="sm" placeholder="https://" :aria-label="localize('link')" />
      </ValueOrExpression>
    </SettingsRow>
    <SettingsRow :label="localize('image_size')" :changed="content.width !== null || content.height !== null" @reset="content = { ...content, width: null, height: null }">
      <div class="flex gap-2">
        <NumberInput v-model="imageWidth" class="w-28" icon="arrows-left-right" :min="1" :label="localize('image_width')" :placeholder="localize('auto')" />
        <NumberInput v-model="imageHeight" class="w-28" icon="arrows-up-down" :min="1" :label="localize('image_height')" :placeholder="content.width === null ? '22' : localize('auto')" />
      </div>
    </SettingsRow>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import type { BlockExpressionScope, TableSlotContent, TableSlotKind } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor'
import NumberInput from '~/xun/editor/inputs/NumberInput.vue'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'

defineOptions({
  name: 'SlotSettings'
})

const props = defineProps<{
  /**
   * Name of what the part shows by itself, like Value for cells and Name for headings
   */
  valueLabel: string
  /**
   * What the expressions of the slot can use
   */
  scope: BlockExpressionScope
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

const content = defineModel<TableSlotContent>({ required: true })

const localize = useLocalize('tables')

const kind = useModelField(content, 'kind')
const text = useModelField(content, 'text')
const image = useModelField(content, 'image')
const imageWidth = useModelField(content, 'width')
const imageHeight = useModelField(content, 'height')

const textValue = computed({
  get: () => text.value.value,
  set: (value: string) => {
    text.value = {
      ...text.value,
      value
    }
  }
})

const link = computed({
  get: () => image.value.value ?? '',
  set: (value: string) => {
    image.value = {
      ...image.value,
      value: value === '' ? null : value
    }
  }
})

const kindOptions = computed((): SelectOption<TableSlotKind>[] => [
  { value: 'value', label: props.valueLabel, image: 'align-left' },
  { value: 'text', label: localize('text'), image: 'font' },
  { value: 'image', label: localize('image'), image: 'image' }
])
</script>
