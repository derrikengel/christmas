import { computed, ref, type Ref } from 'vue'

// Wraps a controlled dialog's open state so Reka UI can't close it (Escape, backdrop click, close
// button) while `isDirty()` reports unsaved input — instead of closing, it flips
// `discardConfirmOpen` so the caller can render a confirmation dialog. `source` is either a plain
// boolean ref, or a writable computed standing in for one when "open" is really derived from other
// state (e.g. an editingGift ref being non-null) and closing means clearing that state instead of
// flipping a boolean.
export function useDiscardableDialog(source: Ref<boolean>, isDirty: () => boolean) {
  const discardConfirmOpen = ref(false)

  const open = computed({
    get: () => source.value,
    set: (value) => {
      if (value) {
        source.value = true
        return
      }
      if (isDirty()) {
        discardConfirmOpen.value = true
        return
      }
      source.value = false
    },
  })

  function confirmDiscard() {
    discardConfirmOpen.value = false
    source.value = false
  }

  return { open, discardConfirmOpen, confirmDiscard }
}
