<template>
  <div class="max-w-full overflow-x-auto">
    <table class="w-full table-fixed border-separate border-spacing-0 bg-surface text-sm leading-[1.3] whitespace-nowrap text-white [&_td]:px-3.5 [&_tbody_td]:h-13.5 [&_tbody_td]:border-t [&_tbody_td]:border-[#232427] [&_thead_td]:h-8.5 [&_thead_td]:bg-surface-hover [&_thead_td]:text-[11px] [&_thead_td]:text-white/55">
      <thead>
        <tr>
          <slot name="header" />
        </tr>
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
defineOptions({
  name: 'ListTable'
})

defineSlots<{
  /**
   * Cells of the heading row
   */
  header: () => unknown
  /**
   * Rows of the table
   */
  default: () => unknown
}>()
</script>
