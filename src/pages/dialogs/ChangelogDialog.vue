<template>
  <SFDialog :title="`${localize('release')} ${VERSION}`" size="md" height="75vh">
    <ChangelogSections v-if="RELEASE" :release="RELEASE" />

    <template #buttons>
      <SFButton block @click="accept">
        {{ localize.global('dialog.shared.continue') }}
      </SFButton>
    </template>
  </SFDialog>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFDialog from '@library/SFDialog.vue'
import { useLocalize } from '@utils/localization'
import { CHANGELOG } from '~/core/changelog'
import { MODULE_VERSION, Site } from '~/core/site'
import ChangelogSections from '~/pages/changelog/ChangelogSections.vue'

defineOptions({
  name: 'ChangelogDialog'
})

const emit = defineEmits<{
  close: []
}>()

const VERSION = MODULE_VERSION
const RELEASE = CHANGELOG[VERSION]

const localize = useLocalize('dialog.changelog')

function accept() {
  Site.options.version_accepted = VERSION

  emit('close')
}
</script>
