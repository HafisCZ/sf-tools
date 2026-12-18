<template>
  <SFDialog :title="props.title" size="sm">
    <SFParagraph>{{ props.message }}</SFParagraph>

    <template #buttons>
      <SFButton block @click="emit('close', false)">
        {{ props.cancel }}
      </SFButton>
      <SFButton variant="primary" block class="uppercase" @click="emit('close', true)">
        {{ props.confirm }}
      </SFButton>
    </template>
  </SFDialog>
</template>

<script setup lang="ts">
import SFButton from '@library/SFButton.vue'
import SFDialog from '@library/SFDialog.vue'
import SFParagraph from '@library/SFParagraph.vue'

defineOptions({
  name: 'TableConfirmDialog'
})

const props = defineProps<{
  /**
   * Question shown at the top
   */
  title: string
  /**
   * Text under the question
   */
  message: string
  /**
   * Text of the button that goes ahead
   */
  confirm: string
  /**
   * Text of the button that backs out
   */
  cancel: string
}>()

const emit = defineEmits<{
  /**
   * The dialog closed, true when the user went ahead
   */
  close: [confirmed: boolean]
}>()
</script>
