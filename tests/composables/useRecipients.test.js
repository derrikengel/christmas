import { describe, it, expect, vi, beforeEach } from 'vitest'

function createQueryBuilder(result) {
  const builder = {
    select: vi.fn(() => builder),
    insert: vi.fn(() => builder),
    update: vi.fn(() => builder),
    delete: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    single: vi.fn(() => builder),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  }
  return builder
}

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

  it('sets error and leaves recipients empty when fetch fails', async () => {
    const builder = createQueryBuilder({ data: null, error: { message: 'Fetch failed' } })
    mockFrom.mockReturnValue(builder)

    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { recipients, error, fetchRecipients } = useRecipients()

    await fetchRecipients()

    expect(error.value).toBe('Fetch failed')
    expect(recipients.value).toEqual([])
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

  it('createRecipient sets error and returns null on failure without throwing', async () => {
    const builder = createQueryBuilder({ data: null, error: { message: 'Insert failed' } })
    mockFrom.mockReturnValue(builder)

    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { recipients, error, createRecipient } = useRecipients()

    const result = await createRecipient('Sue')

    expect(error.value).toBe('Insert failed')
    expect(result).toBe(null)
    expect(recipients.value).toEqual([])
  })

  it('createRecipient rejects an empty or whitespace-only name without calling supabase', async () => {
    const { useRecipients } = await import('../../src/composables/useRecipients.js')
    const { error, createRecipient } = useRecipients()

    const result = await createRecipient('   ')

    expect(result).toBe(null)
    expect(error.value).toBe('Recipient name is required')
    expect(mockFrom).not.toHaveBeenCalled()
  })
})
