import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createQueryBuilder } from '../helpers/supabaseQueryBuilder.js'

const mockFrom = vi.fn()

vi.mock('../../src/lib/supabase.js', () => ({
  supabase: {
    from: (...args) => mockFrom(...args),
  },
}))

const CONTEXT_ID = 'ctx-1'
const RECIPIENT_ID = 'recipient-1'

function mockContextLookup(result = { data: { id: CONTEXT_ID }, error: null }) {
  return createQueryBuilder(result)
}

describe('useGifts', () => {
  beforeEach(() => {
    vi.resetModules()
    mockFrom.mockReset()
  })

  it('fetchGifts splits mixed-status results into gifts and returnedGifts', async () => {
    const contextBuilder = mockContextLookup()
    const mixedGifts = [
      { id: 'g1', name: 'Lego', status: 'Purchased' },
      { id: 'g2', name: 'Sweater', status: 'Return' },
      { id: 'g3', name: 'Book', status: 'Wrapped' },
    ]
    const giftsBuilder = createQueryBuilder({ data: mixedGifts, error: null })

    mockFrom.mockImplementation((table) => {
      if (table === 'tracking_contexts') return contextBuilder
      if (table === 'gifts') return giftsBuilder
      throw new Error(`Unexpected table: ${table}`)
    })

    const { useGifts } = await import('../../src/composables/useGifts.js')
    const { gifts, returnedGifts, fetchGifts } = useGifts(RECIPIENT_ID)

    await fetchGifts()

    expect(giftsBuilder.eq).toHaveBeenCalledWith('tracking_context_id', CONTEXT_ID)
    expect(giftsBuilder.eq).toHaveBeenCalledWith('year', new Date().getFullYear())
    expect(gifts.value).toEqual([
      { id: 'g1', name: 'Lego', status: 'Purchased' },
      { id: 'g3', name: 'Book', status: 'Wrapped' },
    ])
    expect(returnedGifts.value).toEqual([{ id: 'g2', name: 'Sweater', status: 'Return' }])
  })

  it('addGift reuses the contextId already resolved by fetchGifts instead of re-querying tracking_contexts', async () => {
    const contextBuilder = mockContextLookup()
    const giftsBuilder = createQueryBuilder({ data: [], error: null })
    const insertBuilder = createQueryBuilder({
      data: { id: 'g4', name: 'Puzzle', status: 'Purchased' },
      error: null,
    })

    mockFrom.mockImplementation((table) => {
      if (table === 'tracking_contexts') return contextBuilder
      if (table === 'gifts') return giftsBuilder
      throw new Error(`Unexpected table: ${table}`)
    })

    const { useGifts } = await import('../../src/composables/useGifts.js')
    const { fetchGifts, addGift } = useGifts(RECIPIENT_ID)

    await fetchGifts()

    mockFrom.mockImplementation((table) => {
      if (table === 'gifts') return insertBuilder
      throw new Error(`Unexpected table for addGift: ${table}`)
    })

    await addGift({ name: 'Puzzle' })

    const trackingContextCalls = mockFrom.mock.calls.filter(([table]) => table === 'tracking_contexts')
    expect(trackingContextCalls.length).toBe(1)
    expect(insertBuilder.insert).toHaveBeenCalledWith({ name: 'Puzzle', tracking_context_id: CONTEXT_ID })
  })

  it('addGift surfaces a check-constraint error via error without throwing', async () => {
    const contextBuilder = mockContextLookup()
    const insertBuilder = createQueryBuilder({
      data: null,
      error: { message: 'new row for relation "gifts" violates check constraint "gifts_cost_check"' },
    })

    mockFrom.mockImplementation((table) => {
      if (table === 'tracking_contexts') return contextBuilder
      if (table === 'gifts') return insertBuilder
      throw new Error(`Unexpected table: ${table}`)
    })

    const { useGifts } = await import('../../src/composables/useGifts.js')
    const { addError, addGift } = useGifts(RECIPIENT_ID)

    const result = await addGift({ name: 'Bad Gift', cost: -5 })

    expect(result).toBe(null)
    expect(addError.value).toBe(
      'new row for relation "gifts" violates check constraint "gifts_cost_check"',
    )
  })

  it('a failed addGift does not set fetchError, and a stale addError does not bleed into a later fetchGifts', async () => {
    const contextBuilder = mockContextLookup()
    const insertBuilder = createQueryBuilder({
      data: null,
      error: { message: 'new row for relation "gifts" violates check constraint "gifts_cost_check"' },
    })
    const giftsBuilder = createQueryBuilder({ data: [], error: null })

    mockFrom.mockImplementation((table) => {
      if (table === 'tracking_contexts') return contextBuilder
      if (table === 'gifts') return insertBuilder
      throw new Error(`Unexpected table: ${table}`)
    })

    const { useGifts } = await import('../../src/composables/useGifts.js')
    const { fetchError, addError, fetchGifts, addGift } = useGifts(RECIPIENT_ID)

    await addGift({ name: 'Bad Gift', cost: -5 })
    expect(addError.value).toBeTruthy()
    expect(fetchError.value).toBe(null)

    mockFrom.mockImplementation((table) => {
      if (table === 'tracking_contexts') return contextBuilder
      if (table === 'gifts') return giftsBuilder
      throw new Error(`Unexpected table: ${table}`)
    })

    await fetchGifts()
    expect(fetchError.value).toBe(null)
    // addError is a separate concern and is allowed to remain set independently of fetch succeeding
  })

  it('updateGift calls update scoped by eq("id", ...)', async () => {
    const contextBuilder = mockContextLookup()
    const updatedGift = { id: 'g1', name: 'Lego', cost: 20, status: 'Purchased' }
    const updateBuilder = createQueryBuilder({ data: updatedGift, error: null })

    mockFrom.mockImplementation((table) => {
      if (table === 'tracking_contexts') return contextBuilder
      if (table === 'gifts') return updateBuilder
      throw new Error(`Unexpected table: ${table}`)
    })

    const { useGifts } = await import('../../src/composables/useGifts.js')
    const { updateGift } = useGifts(RECIPIENT_ID)

    const result = await updateGift('g1', { cost: 20 })

    expect(updateBuilder.update).toHaveBeenCalledWith({ cost: 20 })
    expect(updateBuilder.eq).toHaveBeenCalledWith('id', 'g1')
    expect(result).toEqual(updatedGift)
  })

  it('deleteGift calls delete scoped by eq("id", ...)', async () => {
    const deleteBuilder = createQueryBuilder({ data: null, error: null })

    mockFrom.mockImplementation((table) => {
      if (table === 'gifts') return deleteBuilder
      throw new Error(`Unexpected table: ${table}`)
    })

    const { useGifts } = await import('../../src/composables/useGifts.js')
    const { deleteGift } = useGifts(RECIPIENT_ID)

    await deleteGift('g1')

    expect(deleteBuilder.delete).toHaveBeenCalled()
    expect(deleteBuilder.eq).toHaveBeenCalledWith('id', 'g1')
  })
})
