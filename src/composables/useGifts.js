import { ref, computed } from 'vue'
import { supabase } from '../lib/supabase.js'
import { useTrackingContexts } from './useTrackingContexts.js'

export function useGifts(recipientId) {
  const rawGifts = ref([])
  const fetchLoading = ref(false)
  const fetchError = ref(null)
  const addLoading = ref(false)
  const addError = ref(null)
  const updateLoading = ref(false)
  const updateError = ref(null)
  const deleteLoading = ref(false)
  const deleteError = ref(null)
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
    fetchLoading.value = true
    try {
      const { id: contextId, error: contextError } = await resolveContextId()

      if (contextError) {
        fetchError.value = contextError
        return
      }

      // "current year" per CLAUDE.md's Year model — this slice hardcodes it to the
      // system clock; real year-switching is a later increment (see ROADMAP.md).
      const { data, error: supabaseError } = await supabase
        .from('gifts')
        .select('*')
        .eq('tracking_context_id', contextId)
        .eq('year', new Date().getFullYear())

      if (supabaseError) {
        fetchError.value = supabaseError.message
        return
      }

      rawGifts.value = data ?? []
      fetchError.value = null
    } catch (e) {
      fetchError.value = e?.message ?? 'Failed to fetch gifts'
    } finally {
      fetchLoading.value = false
    }
  }

  async function addGift(fields) {
    addLoading.value = true
    try {
      const { id: contextId, error: contextError } = await resolveContextId()

      if (contextError) {
        addError.value = contextError
        return null
      }

      const { data, error: supabaseError } = await supabase
        .from('gifts')
        .insert({ ...fields, tracking_context_id: contextId })
        .select()
        .single()

      if (supabaseError) {
        addError.value = supabaseError.message
        return null
      }

      rawGifts.value = [...rawGifts.value, data]
      addError.value = null
      return data
    } catch (e) {
      addError.value = e?.message ?? 'Failed to add gift'
      return null
    } finally {
      addLoading.value = false
    }
  }

  async function updateGift(id, fields) {
    updateLoading.value = true
    try {
      const { data, error: supabaseError } = await supabase
        .from('gifts')
        .update(fields)
        .eq('id', id)
        .select()
        .single()

      if (supabaseError) {
        updateError.value = supabaseError.message
        return null
      }

      rawGifts.value = rawGifts.value.map((gift) => (gift.id === id ? data : gift))
      updateError.value = null
      return data
    } catch (e) {
      updateError.value = e?.message ?? 'Failed to update gift'
      return null
    } finally {
      updateLoading.value = false
    }
  }

  async function deleteGift(id) {
    deleteLoading.value = true
    try {
      const { error: supabaseError } = await supabase.from('gifts').delete().eq('id', id)

      if (supabaseError) {
        deleteError.value = supabaseError.message
        return
      }

      rawGifts.value = rawGifts.value.filter((gift) => gift.id !== id)
      deleteError.value = null
    } catch (e) {
      deleteError.value = e?.message ?? 'Failed to delete gift'
    } finally {
      deleteLoading.value = false
    }
  }

  return {
    gifts,
    returnedGifts,
    fetchLoading,
    fetchError,
    addLoading,
    addError,
    updateLoading,
    updateError,
    deleteLoading,
    deleteError,
    fetchGifts,
    addGift,
    updateGift,
    deleteGift,
  }
}
