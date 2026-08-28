import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'

const mockAuth = {
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: mockAuth,
  },
}))

describe('useAuth', () => {
  let authStateCallback: (event: AuthChangeEvent, session: Session | null) => void

  beforeEach(() => {
    vi.resetModules()
    mockAuth.getSession.mockReset()
    mockAuth.onAuthStateChange.mockReset()
    mockAuth.signInWithPassword.mockReset()
    mockAuth.signOut.mockReset()

    mockAuth.getSession.mockResolvedValue({ data: { session: null } })
    mockAuth.onAuthStateChange.mockImplementation((callback: typeof authStateCallback) => {
      authStateCallback = callback
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    mockAuth.signOut.mockResolvedValue({ error: null })
  })

  it('clears error on successful sign in, and user is updated via onAuthStateChange', async () => {
    const { useAuth } = await import('../../src/composables/useAuth')
    const { user, error, signIn } = useAuth()

    mockAuth.signInWithPassword.mockResolvedValue({
      data: { user: { id: '123', email: 'a@example.com' } },
      error: null,
    })

    await signIn('a@example.com', 'password123')

    expect(error.value).toBe(null)

    const fakeUser = { id: '123', email: 'a@example.com' }
    authStateCallback('SIGNED_IN', { user: fakeUser } as unknown as Session)

    expect(user.value).toEqual(fakeUser)
  })

  it('sets error message on failed sign in and does not change user', async () => {
    const { useAuth } = await import('../../src/composables/useAuth')
    const { user, error, signIn } = useAuth()

    mockAuth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' },
    })

    await signIn('bad@example.com', 'wrongpassword')

    expect(error.value).toBe('Invalid login credentials')
    expect(user.value).toBe(null)
  })

  it('does not call signInWithPassword again while a sign-in is already loading', async () => {
    const { useAuth } = await import('../../src/composables/useAuth')
    const { loading, signIn } = useAuth()

    let resolveSignIn: (value: { data: { user: null }; error: null }) => void
    mockAuth.signInWithPassword.mockReturnValue(
      new Promise((resolve) => {
        resolveSignIn = resolve
      }),
    )

    const firstCall = signIn('a@example.com', 'password123')
    expect(loading.value).toBe(true)

    await signIn('a@example.com', 'password123')

    expect(mockAuth.signInWithPassword).toHaveBeenCalledTimes(1)

    resolveSignIn!({ data: { user: null }, error: null })
    await firstCall
  })

  it('signOut calls supabase.auth.signOut', async () => {
    const { useAuth } = await import('../../src/composables/useAuth')
    const { signOut } = useAuth()

    await signOut()

    expect(mockAuth.signOut).toHaveBeenCalled()
  })

  it('sets error when signOut fails', async () => {
    mockAuth.signOut.mockResolvedValue({ error: { message: 'Network error' } })

    const { useAuth } = await import('../../src/composables/useAuth')
    const { error, signOut } = useAuth()

    await signOut()

    expect(error.value).toBe('Network error')
  })

  it('sets error when signIn throws instead of resolving with an error', async () => {
    mockAuth.signInWithPassword.mockRejectedValue(new Error('Network down'))

    const { useAuth } = await import('../../src/composables/useAuth')
    const { error, loading, signIn } = useAuth()

    await signIn('a@example.com', 'password123')

    expect(error.value).toBe('Network down')
    expect(loading.value).toBe(false)
  })

  it('populates user from the initial getSession() result on load', async () => {
    const fakeUser = { id: '456', email: 'b@example.com' }
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: fakeUser } }, error: null })

    const { useAuth } = await import('../../src/composables/useAuth')
    const { user } = useAuth()

    await vi.waitFor(() => {
      expect(user.value).toEqual(fakeUser)
    })
  })

  it('sets error when the initial getSession() call fails', async () => {
    mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: { message: 'Corrupted session' } })

    const { useAuth } = await import('../../src/composables/useAuth')
    const { error } = useAuth()

    await vi.waitFor(() => {
      expect(error.value).toBe('Corrupted session')
    })
  })
})
