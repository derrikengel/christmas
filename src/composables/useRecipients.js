import { ref } from 'vue'
import { supabase } from '../lib/supabase.js'

const recipients = ref([])
const loading = ref(false)
const error = ref(null)

async function fetchRecipients() {
  loading.value = true
  try {
    const { data, error: fetchError } = await supabase
      .from('recipients')
      .select('*')
      .order('created_at')

    if (fetchError) {
      error.value = fetchError.message
      return
    }

    recipients.value = data ?? []
    error.value = null
  } catch (e) {
    error.value = e?.message ?? 'Failed to fetch recipients'
  } finally {
    loading.value = false
  }
}

async function createRecipient(name) {
  const trimmedName = name?.trim() ?? ''
  if (!trimmedName) {
    error.value = 'Recipient name is required'
    return null
  }

  loading.value = true
  try {
    const { data, error: insertError } = await supabase
      .from('recipients')
      .insert({ name: trimmedName })
      .select()
      .single()

    if (insertError) {
      error.value = insertError.message
      return null
    }

    recipients.value = [...recipients.value, data]
    error.value = null
    return data
  } catch (e) {
    error.value = e?.message ?? 'Failed to create recipient'
    return null
  } finally {
    loading.value = false
  }
}

export function useRecipients() {
  return { recipients, loading, error, fetchRecipients, createRecipient }
}
