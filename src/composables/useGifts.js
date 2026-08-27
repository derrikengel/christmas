import { ref, computed } from 'vue'
import { supabase } from '../lib/supabase.js'
import { useTrackingContexts } from './useTrackingContexts.js'

export function useGifts(recipientId) {
  const rawGifts = ref([])
  const loading = ref(false)
  const error = ref(null)
  let cachedContextId = null

  const gifts = computed(() => rawGifts.value.filter((gift) => gift.status !== 'Return'))
  const returnedGifts = computed(() => rawGifts.value.filter((gift) => gift.status === 'Return'))

  const { getContextIdForRecipient } = useTrackingContexts()

  async function resolveContextId() {
    if (cachedContextId) {
      return { id: cachedContextId, error: null }
    }

    const { id, error: contextError } = await getContextIdForRecipient(recipientId)

    if (!contextError) {
      cachedContextId = id
    }

    return { id, error: contextError }
  }

  async function fetchGifts() {
    loading.value = true
    try {
      const { id: contextId, error: contextError } = await resolveContextId()

      if (contextError) {
        error.value = contextError
        return
      }

      // "current year" per CLAUDE.md's Year model — this slice hardcodes it to the
      // system clock; real year-switching is a later increment (see ROADMAP.md).
      const { data, error: fetchError } = await supabase
        .from('gifts')
        .select('*')
        .eq('tracking_context_id', contextId)
        .eq('year', new Date().getFullYear())

      if (fetchError) {
        error.value = fetchError.message
        return
      }

      rawGifts.value = data ?? []
      error.value = null
    } catch (e) {
      error.value = e?.message ?? 'Failed to fetch gifts'
    } finally {
      loading.value = false
    }
  }

  async function addGift(fields) {
    loading.value = true
    try {
      const { id: contextId, error: contextError } = await resolveContextId()

      if (contextError) {
        error.value = contextError
        return null
      }

      const { data, error: insertError } = await supabase
        .from('gifts')
        .insert({ ...fields, tracking_context_id: contextId })
        .select()
        .single()

      if (insertError) {
        error.value = insertError.message
        return null
      }

      rawGifts.value = [...rawGifts.value, data]
      error.value = null
      return data
    } catch (e) {
      error.value = e?.message ?? 'Failed to add gift'
      return null
    } finally {
      loading.value = false
    }
  }

  async function updateGift(id, fields) {
    loading.value = true
    try {
      const { data, error: updateError } = await supabase
        .from('gifts')
        .update(fields)
        .eq('id', id)
        .select()
        .single()

      if (updateError) {
        error.value = updateError.message
        return null
      }

      rawGifts.value = rawGifts.value.map((gift) => (gift.id === id ? data : gift))
      error.value = null
      return data
    } catch (e) {
      error.value = e?.message ?? 'Failed to update gift'
      return null
    } finally {
      loading.value = false
    }
  }

  async function deleteGift(id) {
    loading.value = true
    try {
      const { error: deleteError } = await supabase.from('gifts').delete().eq('id', id)

      if (deleteError) {
        error.value = deleteError.message
        return
      }

      rawGifts.value = rawGifts.value.filter((gift) => gift.id !== id)
      error.value = null
    } catch (e) {
      error.value = e?.message ?? 'Failed to delete gift'
    } finally {
      loading.value = false
    }
  }

  return { gifts, returnedGifts, loading, error, fetchGifts, addGift, updateGift, deleteGift }
}
