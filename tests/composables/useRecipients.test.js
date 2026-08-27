import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createQueryBuilder } from '../helpers/supabaseQueryBuilder.js'

const mockFrom = vi.fn()

vi.mock('../../src/lib/supabase.js', () => ({
  supabase: {
    from: (...args) => mockFrom(...args),
  },
}))

describe('useRecipients', () => {
  beforeEach(() => {
    vi.resetModules()
    mockFrom.mockReset()
  })

  it('fetchRecipients populates recipients from the query result', async () => {
    const fakeRecipients = [
      { id: '1', name: 'Mary' },
      { id: '2', name: 'John' },
    ]
    const builder = createQueryBuilder({ data: fakeRecipients, error: null })
    mockFrom.mockReturnValue(builder)

    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { recipients, fetchRecipients } = useRecipients()

    await fetchRecipients()

    expect(mockFrom).toHaveBeenCalledWith('recipients')
    expect(builder.select).toHaveBeenCalledWith('*')
    expect(builder.order).toHaveBeenCalledWith('created_at')
    expect(recipients.value).toEqual(fakeRecipients)
  })

  it('sets fetchError and leaves recipients empty when fetch fails', async () => {
    const builder = createQueryBuilder({ data: null, error: { message: 'Fetch failed' } })
    mockFrom.mockReturnValue(builder)

    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { recipients, fetchError, fetchRecipients } = useRecipients()

    await fetchRecipients()

    expect(fetchError.value).toBe('Fetch failed')
    expect(recipients.value).toEqual([])
  })

  it('fetchLoading is true only during fetchRecipients, independent of createLoading', async () => {
    const builder = createQueryBuilder({ data: [], error: null })
    mockFrom.mockReturnValue(builder)

    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { fetchLoading, createLoading, fetchRecipients } = useRecipients()

    expect(fetchLoading.value).toBe(false)
    const promise = fetchRecipients()
    expect(fetchLoading.value).toBe(true)
    expect(createLoading.value).toBe(false)
    await promise
    expect(fetchLoading.value).toBe(false)
  })

  it('createRecipient inserts only { name } and appends the returned row on success', async () => {
    const newRecipient = { id: '3', name: 'Sue' }
    const builder = createQueryBuilder({ data: newRecipient, error: null })
    mockFrom.mockReturnValue(builder)

    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { recipients, createRecipient } = useRecipients()

    const result = await createRecipient('Sue')

    expect(mockFrom).toHaveBeenCalledWith('recipients')
    expect(builder.insert).toHaveBeenCalledWith({ name: 'Sue' })
    expect(result).toEqual(newRecipient)
    expect(recipients.value).toEqual([newRecipient])
  })

  it('createRecipient sets createError and returns null on failure without throwing', async () => {
    const builder = createQueryBuilder({ data: null, error: { message: 'Insert failed' } })
    mockFrom.mockReturnValue(builder)

    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { recipients, createError, createRecipient } = useRecipients()

    const result = await createRecipient('Sue')

    expect(createError.value).toBe('Insert failed')
    expect(result).toBe(null)
    expect(recipients.value).toEqual([])
  })

  it('createRecipient rejects an empty or whitespace-only name without calling supabase', async () => {
    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { createError, createRecipient } = useRecipients()

    const result = await createRecipient('   ')

    expect(result).toBe(null)
    expect(createError.value).toBe('Recipient name is required')
    expect(mockFrom).not.toHaveBeenCalled()
  })
})
