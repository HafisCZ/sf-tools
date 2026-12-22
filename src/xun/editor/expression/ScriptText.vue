<template>
  <template v-for="(token, index) in tokens" :key="index">
    <span v-if="token.color" class="whitespace-nowrap"><span class="mr-1 inline-block size-2.75 rounded-xs border border-white/35 align-[-1px]" :style="{ background: token.color }" />{{ token.text }}</span>
    <span v-else :style="{ color: token.category && getWordColor(token.category) }">{{ token.text }}</span>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getWordColor } from '~/xun/configuration/definitions/categories'
import type { TableNode } from '~/xun/configuration/types'
import type { TableEditorState } from '~/xun/editor/editor-state'
import { getScriptTokens } from '~/xun/editor/expression/expression-text'

defineOptions({
  name: 'ScriptText'
})

const props = defineProps<{
  /**
   * The pieces written out as script text
   */
  node: TableNode
  /**
   * Parameter names of the function the pieces belong to
   */
  parameters: string[] | null
  /**
   * The editor whose variables the pieces can use
   */
  editor: TableEditorState
}>()

const tokens = computed(() => (props.node ? getScriptTokens(props.node, props.editor.variables.value, props.parameters) : []))
</script>
