import { watch } from 'vue'

export function useEditDetection(read: () => unknown, onEdit: () => void) {
  let filledText = readText()

  watch(readText, (text) => {
    if (text !== filledText) {
      onEdit()
    }
  })

  function readText() {
    return JSON.stringify(read())
  }

  function markFilled() {
    filledText = readText()
  }

  return { markFilled }
}
