import { ref } from 'vue'
import { supabase } from '../lib/supabase.js'

const user = ref(null)
const loading = ref(false)
const error = ref(null)

supabase.auth
  .getSession()
  .then(({ data, error: sessionError }) => {
    if (sessionError) {
      error.value = sessionError.message
      return
    }
    user.value = data?.session?.user ?? null
  })
  .catch((e) => {
    error.value = e?.message ?? 'Failed to restore session'
  })

supabase.auth.onAuthStateChange((_event, session) => {
  user.value = session?.user ?? null
})

async function signIn(email, password) {
  if (loading.value) return

  loading.value = true
  try {
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (signInError) {
      error.value = signInError.message
      return
    }

    error.value = null
  } catch (e) {
    error.value = e?.message ?? 'Sign in failed'
  } finally {
    loading.value = false
  }
}

async function signOut() {
  const { error: signOutError } = await supabase.auth.signOut()

  if (signOutError) {
    error.value = signOutError.message
  }
}

export function useAuth() {
  return { user, loading, error, signIn, signOut }
}
