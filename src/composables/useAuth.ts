import { ref } from 'vue'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

const user = ref<User | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

supabase.auth
  .getSession()
  .then(({ data, error: sessionError }) => {
    if (sessionError) {
      error.value = sessionError.message
      return
    }
    user.value = data?.session?.user ?? null
  })
  .catch((e: unknown) => {
    error.value = e instanceof Error ? e.message : 'Failed to restore session'
  })

supabase.auth.onAuthStateChange((_event, session) => {
  user.value = session?.user ?? null
})

async function signIn(email: string, password: string) {
  if (loading.value) return

  loading.value = true
  try {
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (signInError) {
      error.value = signInError.message
      return
    }

    error.value = null
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Sign in failed'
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
