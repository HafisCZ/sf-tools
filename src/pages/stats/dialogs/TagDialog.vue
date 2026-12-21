<template>
  <SFDialog :title="localize('title')" size="sm">
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-1.5">
        <span class="font-bold text-white">{{ localize.global('general.tags') }}</span>
        <div class="h-[30vh] overflow-y-auto p-1">
          <div class="flex flex-wrap gap-2">
            <span v-for="(tag, index) in tags" :key="tag.name" class="flex rounded text-xs leading-none font-bold outline-offset-1 outline-accent" :class="{ 'outline-2': tag.name === currentTag.name }" :style="getTagStyle(tag.name, tag.name === currentTag.name ? currentTag : tag)">
              <button type="button" class="cursor-pointer py-2 pr-4 pl-3 outline-none focus-visible:underline" :aria-pressed="tag.name === currentTag.name" @click="toggleTag(index)">{{ tag.name }}</button>
              <button type="button" class="flex cursor-pointer items-center pr-2 outline-none focus-visible:opacity-60" :aria-label="tag.name" @click="removeTag(index)">
                <SFIcon name="xmark" />
              </button>
            </span>
          </div>
        </div>
      </div>
      <div class="grid grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_auto] items-start gap-2">
        <SFInput ref="name-ref" v-model="currentTag.name" :label="localize('insert.placeholder')" @keydown.enter="insertTag" />
        <SFInput ref="background-ref" v-model="currentTag.background" :label="localize('color.background')" :placeholder="currentTag.name ? stringToColor(currentTag.name).slice(1, 7).toUpperCase() : 'RRGGBB'" :validator="validateColor" validation-trigger="immediate" maxlength="7" @keydown.enter="insertTag" />
        <SFInput ref="foreground-ref" v-model="currentTag.foreground" :label="localize('color.foreground')" placeholder="FFFFFF" :validator="validateColor" validation-trigger="immediate" maxlength="7" @keydown.enter="insertTag" />
        <SFTooltip :content="localize('insert.tooltip')">
          <SFButton variant="outline" icon class="mt-[calc(1lh+0.375rem)] min-h-9.5 min-w-9.5" :aria-label="localize('insert.tooltip')" @click="insertTag">
            <SFIcon name="plus" />
          </SFButton>
        </SFTooltip>
      </div>
    </div>

    <template #buttons>
      <SFButton block :disabled="isSubmitting" @click="emit('close', false)">
        {{ localize.global('dialog.shared.cancel') }}
      </SFButton>
      <SFButton block :disabled="isSubmitting" @click="clearTags">
        {{ localize('clear') }}
      </SFButton>
      <SFButton variant="primary" block :disabled="isSubmitting ? 'loading' : !isValid" @click="submit">
        {{ localize.global('dialog.shared.apply') }}
      </SFButton>
    </template>
  </SFDialog>
</template>

<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import SFButton from '@library/SFButton.vue'
import SFDialog from '@library/SFDialog.vue'
import SFIcon from '@library/SFIcon.vue'
import SFInput from '@library/SFInput.vue'
import SFTooltip from '@library/SFTooltip.vue'
import { stringToColor } from '@utils/colors'
import { useLocalize } from '@utils/localization'
import { toArray, toRecord, unique, useSubmit } from '@utils/utils'
import { useComponentValidation, validationError } from '@utils/validations'
import { Site } from '~/core/site'
import { DatabaseManager } from '~/data/database-manager'
import { type RawEntity } from '~/data/types'
import { getTagStyle } from '~/pages/stats/stats'

defineOptions({
  name: 'TagDialog'
})

const props = defineProps<{
  /**
   * Timestamps of whole files to tag
   */
  timestamps?: number[]
  /**
   * Single entries to tag, used when no timestamps are given
   */
  instances?: RawEntity[]
}>()

const emit = defineEmits<{
  close: [changed: boolean]
}>()

const localize = useLocalize('dialog.edit_file_tag')

const initialNames = props.timestamps ? Object.keys(DatabaseManager.getTagsForTimestamp(props.timestamps)) : unique((props.instances ?? []).flatMap((instance) => toArray(instance.tag)))

const tags = ref(initialNames.map((name) => createTag(name)))
const currentTag = ref(createTag(''))

const isValid = useComponentValidation(useTemplateRef('name-ref'), useTemplateRef('background-ref'), useTemplateRef('foreground-ref'))

const { submit, isSubmitting } = useSubmit(async () => {
  insertTag()

  const values = tags.value.map((tag) => tag.name)

  const tagsChanged = values.length !== initialNames.length || values.some((name) => !initialNames.includes(name))
  const colorsChanged = tags.value.some((tag) => {
    const savedTag = createTag(tag.name)

    return tag.background !== savedTag.background || tag.foreground !== savedTag.foreground
  })

  // Saving the tags puts them on every entry, a color change alone must not do that
  if (tagsChanged || !colorsChanged) {
    if (props.timestamps) {
      const { players, groups } = DatabaseManager.getFile(undefined, props.timestamps)

      await DatabaseManager.setTags([...players, ...groups], values)
    } else {
      await DatabaseManager.setTags(props.instances ?? [], values)
    }
  }

  if (colorsChanged) {
    Site.options.tag_colors = toRecord(tags.value, (tag) => [tag.name, { background: tag.background, foreground: tag.foreground }], { ...Site.options.tag_colors })
  }

  emit('close', true)
})

function createTag(name: string) {
  const color = Site.options.tag_colors[name]

  return {
    name,
    background: color?.background ?? '',
    foreground: color?.foreground ?? ''
  }
}

function validateColor(value: string | null) {
  return !value || /^#?[\da-f]{6}$/i.test(value) ? null : validationError(localize('color.invalid'))
}

function insertTag() {
  const name = currentTag.value.name.trim()

  if (name && isValid.value) {
    const index = tags.value.findIndex((tag) => tag.name === name)

    if (index !== -1) {
      tags.value[index] = { ...currentTag.value, name }
    } else if (currentTag.value.background || currentTag.value.foreground) {
      tags.value.push({ ...currentTag.value, name })
    } else {
      tags.value.push(createTag(name))
    }

    currentTag.value = createTag('')
  }
}

function toggleTag(index: number) {
  const isSelected = tags.value[index].name === currentTag.value.name

  insertTag()

  currentTag.value = isSelected ? createTag('') : { ...tags.value[index] }
}

function removeTag(index: number) {
  if (tags.value[index].name === currentTag.value.name) {
    currentTag.value = createTag('')
  }

  tags.value.splice(index, 1)
}

function clearTags() {
  tags.value = []

  currentTag.value = createTag('')
}
</script>
