import { ref } from 'vue'
import { supabase } from '../lib/supabase.js'

const recipients = ref([])
const fetchLoading = ref(false)
const fetchError = ref(null)
const createLoading = ref(false)
const createError = ref(null)

async function fetchRecipients() {
  fetchLoading.value = true
  try {
    const { data, error: supabaseError } = await supabase
      .from('recipients')
      .select('*')
      .order('created_at')

    if (supabaseError) {
      fetchError.value = supabaseError.message
      return
    }

    recipients.value = data ?? []
    fetchError.value = null
  } catch (e) {
    fetchError.value = e?.message ?? 'Failed to fetch recipients'
  } finally {
    fetchLoading.value = false
  }
}

async function createRecipient(name) {
  const trimmedName = name?.trim() ?? ''
  if (!trimmedName) {
    createError.value = 'Recipient name is required'
    return null
  }

  createLoading.value = true
  try {
    const { data, error: supabaseError } = await supabase
      .from('recipients')
      .insert({ name: trimmedName })
      .select()
      .single()

    if (supabaseError) {
      createError.value = supabaseError.message
      return null
    }

    recipients.value = [...recipients.value, data]
    createError.value = null
    return data
  } catch (e) {
    createError.value = e?.message ?? 'Failed to create recipient'
    return null
  } finally {
    createLoading.value = false
  }
}

export function useRecipients() {
  return {
    recipients,
    fetchLoading,
    fetchError,
    createLoading,
    createError,
    fetchRecipients,
    createRecipient,
  }
}
