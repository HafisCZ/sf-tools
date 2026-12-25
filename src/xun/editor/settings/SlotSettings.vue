<template>
  <SettingsRow :label="localize('shows')">
    <BlockExpressionField v-model="textExpression" :fixed="!isExpression" :options="kindOptions" :label="localize('shows')" :accepts="['any']" :scope="props.scope" :editor="props.editor" @option="setKind">
      <template #fixed="{ open }">
        <SFButton variant="ghost" block class="min-h-8.5! min-w-0 justify-start! gap-2! overflow-hidden border-line! bg-page! py-1.5! pr-9! pl-3! text-sm! font-normal!" :aria-label="localize('shows')" aria-haspopup="listbox" @click="open">
          <span v-if="content.kind === 'value' && ownValue" class="min-w-0 truncate" :style="{ color: getCategoryColor(ownValue.category) }">{{ ownValue.label }}</span>
          <template v-else>
            <SFIcon :name="KIND_ICONS[content.kind]" class="text-muted" />
            <span class="min-w-0 truncate text-white">{{ content.kind === 'value' ? props.valueLabel : localize(content.kind) }}</span>
          </template>
        </SFButton>
      </template>
    </BlockExpressionField>
  </SettingsRow>
  <SettingsRow v-if="content.kind === 'text' && !isExpression" :label="localize('text')">
    <SFInput v-model="textValue" size="sm" :aria-label="localize('text')" />
  </SettingsRow>
  <SettingsRow v-else-if="content.kind === 'image'" :label="localize('link')">
    <ValueOrExpression v-model="image" :label="localize('link')" :accepts="['image']" :scope="props.scope" :editor="props.editor">
      <SFInput v-model="link" size="sm" placeholder="https://" :aria-label="localize('link')" />
    </ValueOrExpression>
  </SettingsRow>
  <slot />
  <SettingsRow v-if="showsImage(content, props.valueExpression)" :label="localize('image_size')" :changed="content.fit !== 'size' || content.width !== null || content.height !== null" @reset="resetImageSize">
    <div class="grid auto-cols-fr grid-flow-col gap-2">
      <SFSelect v-model="imageFit" class="min-w-0" size="sm" :options="fitOptions" :aria-label="localize('image_size')" />
      <template v-if="content.fit === 'size'">
        <NumberInput v-model="imageWidth" icon="arrows-left-right" :min="1" :label="localize('image_width')" :placeholder="localize.global('editor.auto')" />
        <NumberInput v-model="imageHeight" icon="arrows-up-down" :min="1" :label="localize('image_height')" :placeholder="content.width === null ? '22' : localize.global('editor.auto')" />
      </template>
    </div>
  </SettingsRow>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFSelect from '@library/SFSelect.vue'
import { type SelectOption } from '@utils/components'
import type { IconName } from '@utils/icons'
import { useLocalize } from '@utils/localization'
import { useModelField } from '@utils/vue'
import { createBlockExpression } from '~/xun/configuration/block-expression'
import { showsImage } from '~/xun/configuration/defaults'
import { getCategoryColor } from '~/xun/configuration/definitions/categories'
import type { BlockExpression, BlockExpressionScope, TableSlotContent, TableSlotKind } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import BlockExpressionField from '~/xun/editor/expression/BlockExpressionField.vue'
import { getSimpleValue } from '~/xun/editor/expression/expression-text'
import NumberInput from '~/xun/editor/inputs/NumberInput.vue'
import ValueOrExpression from '~/xun/editor/inputs/ValueOrExpression.vue'
import SettingsRow from '~/xun/editor/settings/SettingsRow.vue'
import type { ValuePickerOption } from '~/xun/editor/types'

defineOptions({
  name: 'SlotSettings'
})

const props = defineProps<{
  /**
   * Name of what the part shows by itself, like Value for cells and Name for headings, left out when it shows nothing by itself
   */
  valueLabel?: string
  /**
   * What the part shows by itself, its name stands in for the label when it is one value
   */
  valueExpression?: BlockExpression
  /**
   * What the expressions of the slot can use
   */
  scope: BlockExpressionScope
  /**
   * The editor the settings are in
   */
  editor: TableEditorState
}>()

defineSlots<{
  /**
   * Settings of the shown value, like its format
   */
  default?(): unknown
}>()

const content = defineModel<TableSlotContent>({ required: true })

const localize = useLocalize('tables')

const image = useModelField(content, 'image')
const imageFit = useModelField(content, 'fit')
const imageWidth = useModelField(content, 'width')
const imageHeight = useModelField(content, 'height')

const fitOptions = computed((): SelectOption<TableSlotContent['fit']>[] => [
  {
    value: 'size',
    label: localize('fit_size')
  },
  {
    value: 'contain',
    label: localize('fit_contain')
  },
  {
    value: 'cover',
    label: localize('fit_cover')
  }
])

function resetImageSize() {
  content.value = {
    ...content.value,
    fit: 'size',
    width: null,
    height: null
  }
}

const isExpression = computed(() => content.value.kind === 'text' && content.value.text.dynamic)

const ownValue = computed(() => (props.valueExpression ? getSimpleValue(props.valueExpression.root, props.editor.variables.value) : undefined))

const textExpression = computed({
  get: () => content.value.text.expression,
  set: (expression: BlockExpression) => {
    const hasExpression = expression.root !== null

    content.value = {
      ...content.value,
      kind: hasExpression || (isExpression.value && props.valueLabel === undefined) ? 'text' : isExpression.value ? 'value' : content.value.kind,
      text: {
        ...content.value.text,
        expression,
        dynamic: hasExpression
      }
    }
  }
})

const textValue = computed({
  get: () => content.value.text.value,
  set: (value: string) => {
    content.value = {
      ...content.value,
      text: {
        ...content.value.text,
        value
      }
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

const KIND_ICONS: Record<TableSlotKind, IconName> = {
  value: 'align-left',
  text: 'font',
  image: 'image'
}

const KINDS: TableSlotKind[] = ['value', 'text', 'image']

const kindOptions = computed((): ValuePickerOption[] =>
  KINDS.flatMap((kind) => {
    const label = kind === 'value' ? props.valueLabel : localize(kind)
    if (label === undefined) return []

    return [
      {
        value: kind,
        label,
        icon: KIND_ICONS[kind],
        description: kind === 'value' ? (ownValue.value?.label ?? '') : localize(`${kind}_hint`),
        active: !isExpression.value && content.value.kind === kind
      }
    ]
  })
)

function setKind(value: string) {
  const kind = KINDS.find((entry) => entry === value)
  if (!kind) return

  content.value = {
    ...content.value,
    kind,
    text: {
      ...content.value.text,
      expression: createBlockExpression(),
      dynamic: false
    }
  }
}
</script>
