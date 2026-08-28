import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createQueryBuilder, type QueryBuilder } from '../helpers/supabaseQueryBuilder'

const mockFrom = vi.fn()

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}))

const CONTEXT_ID = 'ctx-1'
const OTHER_CONTEXT_ID = 'ctx-2'
const RECIPIENT_ID = 'recipient-1'
const OTHER_RECIPIENT_ID = 'recipient-2'
const CURRENT_YEAR = new Date().getFullYear()

function mockContextLookup(result = { data: { id: CONTEXT_ID }, error: null }) {
  return createQueryBuilder(result)
}

// Routes supabase.from(table) calls to a queue of builders per table, so tests can assert
// on distinct calls to the same table name (e.g. gift_recipients fetched, then re-fetched;
// or deleted, then inserted).
function routeFrom(map: Record<string, QueryBuilder<unknown> | QueryBuilder<unknown>[]>) {
  const counters: Record<string, number> = {}
  return (table: string) => {
    const entry = map[table]
    if (!entry) {
      throw new Error(`Unexpected table: ${table}`)
    }
    if (Array.isArray(entry)) {
      const idx = counters[table] ?? 0
      counters[table] = idx + 1
      if (idx >= entry.length) {
        throw new Error(`Unexpected extra call to table "${table}" (call #${idx + 1})`)
      }
      return entry[idx]
    }
    return entry
  }
}

describe('useGifts', () => {
  beforeEach(() => {
    vi.resetModules()
    mockFrom.mockReset()
  })

  describe('fetchGifts', () => {
    it('returns a solo gift with a single-entry recipients array matching its own allocation', async () => {
      const contextBuilder = mockContextLookup()
      const ownRows = [
        {
          allocation: 40,
          gift: { id: 'g1', name: 'Lego', status: 'Purchased', cost: 40, year: CURRENT_YEAR },
        },
      ]
      const ownBuilder = createQueryBuilder({ data: ownRows, error: null })
      const sharedRows = [
        {
          gift_id: 'g1',
          allocation: 40,
          tracking_context: { recipient: { id: RECIPIENT_ID, name: 'Alice' } },
        },
      ]
      const sharedBuilder = createQueryBuilder({ data: sharedRows, error: null })

      mockFrom.mockImplementation(
        routeFrom({
          tracking_contexts: contextBuilder,
          gift_recipients: [ownBuilder, sharedBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, fetchGifts } = useGifts(RECIPIENT_ID)

      await fetchGifts()

      expect(ownBuilder.eq).toHaveBeenCalledWith('tracking_context_id', CONTEXT_ID)
      expect(ownBuilder.eq).toHaveBeenCalledWith('gift.year', CURRENT_YEAR)
      expect(sharedBuilder.in).toHaveBeenCalledWith('gift_id', ['g1'])
      expect(gifts.value).toEqual([
        {
          id: 'g1',
          name: 'Lego',
          status: 'Purchased',
          cost: 40,
          year: CURRENT_YEAR,
          allocation: 40,
          recipients: [{ id: RECIPIENT_ID, name: 'Alice', allocation: 40 }],
        },
      ])
    })

    it('returns a shared gift with every co-recipient in recipients, and this instance\'s own allocation at the top level', async () => {
      const contextBuilder = mockContextLookup()
      const ownRows = [
        {
          allocation: 30,
          gift: { id: 'g2', name: 'Bike', status: 'Purchased', cost: 100, year: CURRENT_YEAR },
        },
      ]
      const ownBuilder = createQueryBuilder({ data: ownRows, error: null })
      const sharedRows = [
        {
          gift_id: 'g2',
          allocation: 30,
          tracking_context: { recipient: { id: RECIPIENT_ID, name: 'Alice' } },
        },
        {
          gift_id: 'g2',
          allocation: 70,
          tracking_context: { recipient: { id: OTHER_RECIPIENT_ID, name: 'Bob' } },
        },
      ]
      const sharedBuilder = createQueryBuilder({ data: sharedRows, error: null })

      mockFrom.mockImplementation(
        routeFrom({
          tracking_contexts: contextBuilder,
          gift_recipients: [ownBuilder, sharedBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, fetchGifts } = useGifts(RECIPIENT_ID)

      await fetchGifts()

      expect(gifts.value).toEqual([
        {
          id: 'g2',
          name: 'Bike',
          status: 'Purchased',
          cost: 100,
          year: CURRENT_YEAR,
          allocation: 30,
          recipients: [
            { id: RECIPIENT_ID, name: 'Alice', allocation: 30 },
            { id: OTHER_RECIPIENT_ID, name: 'Bob', allocation: 70 },
          ],
        },
      ])
    })

    it('splits mixed-status results into gifts and returnedGifts', async () => {
      const contextBuilder = mockContextLookup()
      const ownRows = [
        { allocation: 10, gift: { id: 'g1', name: 'Lego', status: 'Purchased', year: CURRENT_YEAR } },
        { allocation: 20, gift: { id: 'g2', name: 'Sweater', status: 'Return', year: CURRENT_YEAR } },
        { allocation: 30, gift: { id: 'g3', name: 'Book', status: 'Wrapped', year: CURRENT_YEAR } },
      ]
      const ownBuilder = createQueryBuilder({ data: ownRows, error: null })
      const sharedBuilder = createQueryBuilder({ data: [], error: null })

      mockFrom.mockImplementation(
        routeFrom({
          tracking_contexts: contextBuilder,
          gift_recipients: [ownBuilder, sharedBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, returnedGifts, fetchGifts } = useGifts(RECIPIENT_ID)

      await fetchGifts()

      expect(gifts.value.map((g) => g.id)).toEqual(['g1', 'g3'])
      expect(returnedGifts.value.map((g) => g.id)).toEqual(['g2'])
    })

    it('filters to the current year via the query itself, not a client-side filter', async () => {
      const contextBuilder = mockContextLookup()
      // A real query scoped to `.eq('gift.year', CURRENT_YEAR)` would never return last year's
      // gift in the first place — the mock reflects that by only returning this year's row.
      const ownRows = [
        { allocation: 10, gift: { id: 'g1', name: 'This year', status: 'Purchased', year: CURRENT_YEAR } },
      ]
      const ownBuilder = createQueryBuilder({ data: ownRows, error: null })
      const sharedBuilder = createQueryBuilder({
        data: [
          {
            gift_id: 'g1',
            allocation: 10,
            tracking_context: { recipient: { id: RECIPIENT_ID, name: 'Alice' } },
          },
        ],
        error: null,
      })

      mockFrom.mockImplementation(
        routeFrom({
          tracking_contexts: contextBuilder,
          gift_recipients: [ownBuilder, sharedBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, fetchGifts } = useGifts(RECIPIENT_ID)

      await fetchGifts()

      expect(ownBuilder.eq).toHaveBeenCalledWith('gift.year', CURRENT_YEAR)
      expect(gifts.value.map((g) => g.id)).toEqual(['g1'])
      expect(sharedBuilder.in).toHaveBeenCalledWith('gift_id', ['g1'])
    })

    it('skips the second query entirely when there are zero gifts this year', async () => {
      const contextBuilder = mockContextLookup()
      const ownBuilder = createQueryBuilder({ data: [], error: null })

      mockFrom.mockImplementation(
        routeFrom({
          tracking_contexts: contextBuilder,
          gift_recipients: [ownBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, fetchGifts } = useGifts(RECIPIENT_ID)

      await fetchGifts()

      expect(gifts.value).toEqual([])
      const giftRecipientCalls = mockFrom.mock.calls.filter(([table]) => table === 'gift_recipients')
      expect(giftRecipientCalls.length).toBe(1)
    })
  })

  describe('addGift', () => {
    it('sets addError and makes no network call when giftRecipients is empty', async () => {
      const { useGifts } = await import('../../src/composables/useGifts')
      const { addError, addGift } = useGifts(RECIPIENT_ID)

      const result = await addGift({ name: 'Puzzle', cost: 20 }, [])

      expect(result).toBe(null)
      expect(addError.value).toBe('A gift must have at least one recipient')
      expect(mockFrom).not.toHaveBeenCalled()
    })

    it('sets addError and makes no network call when allocations do not sum to cost', async () => {
      const { useGifts } = await import('../../src/composables/useGifts')
      const { addError, addGift } = useGifts(RECIPIENT_ID)

      const result = await addGift(
        { name: 'Puzzle', cost: 100 },
        [{ recipientId: RECIPIENT_ID, allocation: 40 }],
      )

      expect(result).toBe(null)
      expect(addError.value).toBe("Recipient allocations must add up to the gift's cost")
      expect(mockFrom).not.toHaveBeenCalled()
    })

    it('inserts the gift row, resolves contexts for each recipient, and bulk-inserts gift_recipients', async () => {
      const insertBuilder = createQueryBuilder({
        data: { id: 'g-new', name: 'Bike', cost: 100 },
        error: null,
      })
      const contextBuilderA = createQueryBuilder({ data: { id: CONTEXT_ID }, error: null })
      const contextBuilderB = createQueryBuilder({ data: { id: OTHER_CONTEXT_ID }, error: null })
      const namesBuilder = createQueryBuilder({
        data: [
          { id: CONTEXT_ID, recipient: { id: RECIPIENT_ID, name: 'Alice' } },
          { id: OTHER_CONTEXT_ID, recipient: { id: OTHER_RECIPIENT_ID, name: 'Bob' } },
        ],
        error: null,
      })
      const linkBuilder = createQueryBuilder({ data: null, error: null })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: insertBuilder,
          tracking_contexts: [contextBuilderA, contextBuilderB, namesBuilder],
          gift_recipients: linkBuilder,
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { addError, addGift } = useGifts(RECIPIENT_ID)

      const giftRecipients = [
        { recipientId: RECIPIENT_ID, allocation: 30 },
        { recipientId: OTHER_RECIPIENT_ID, allocation: 70 },
      ]
      const result = await addGift({ name: 'Bike', cost: 100 }, giftRecipients)

      expect(insertBuilder.insert).toHaveBeenCalledWith({ name: 'Bike', cost: 100 })
      expect(linkBuilder.insert).toHaveBeenCalledWith([
        { gift_id: 'g-new', tracking_context_id: CONTEXT_ID, allocation: 30 },
        { gift_id: 'g-new', tracking_context_id: OTHER_CONTEXT_ID, allocation: 70 },
      ])
      expect(namesBuilder.in).toHaveBeenCalledWith('id', [CONTEXT_ID, OTHER_CONTEXT_ID])
      expect(addError.value).toBe(null)
      expect(result).toEqual({
        id: 'g-new',
        name: 'Bike',
        cost: 100,
        allocation: 30,
        recipients: [
          { id: RECIPIENT_ID, name: 'Alice', allocation: 30 },
          { id: OTHER_RECIPIENT_ID, name: 'Bob', allocation: 70 },
        ],
      })
    })

    it('degrades to null recipient names (and warns) when the name lookup fails, without failing the add', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const insertBuilder = createQueryBuilder({
        data: { id: 'g-new', name: 'Bike', cost: 100 },
        error: null,
      })
      const contextBuilder = createQueryBuilder({ data: { id: CONTEXT_ID }, error: null })
      const namesBuilder = createQueryBuilder({
        data: null,
        error: { message: 'names lookup failed' },
      })
      const linkBuilder = createQueryBuilder({ data: null, error: null })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: insertBuilder,
          tracking_contexts: [contextBuilder, namesBuilder],
          gift_recipients: linkBuilder,
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { addError, addGift } = useGifts(RECIPIENT_ID)

      const result = await addGift(
        { name: 'Bike', cost: 100 },
        [{ recipientId: RECIPIENT_ID, allocation: 100 }],
      )

      expect(addError.value).toBe(null)
      expect(result).toEqual({
        id: 'g-new',
        name: 'Bike',
        cost: 100,
        allocation: 100,
        recipients: [{ id: RECIPIENT_ID, name: null, allocation: 100 }],
      })
      expect(warnSpy).toHaveBeenCalledWith(
        'Failed to resolve recipient names:',
        'names lookup failed',
      )

      warnSpy.mockRestore()
    })

    it('does not append the new gift to rawGifts when this instance\'s own recipient is not among giftRecipients', async () => {
      const insertBuilder = createQueryBuilder({
        data: { id: 'g-new', name: 'Bike', cost: 100 },
        error: null,
      })
      const contextBuilder = createQueryBuilder({ data: { id: OTHER_CONTEXT_ID }, error: null })
      const namesBuilder = createQueryBuilder({
        data: [{ id: OTHER_CONTEXT_ID, recipient: { id: OTHER_RECIPIENT_ID, name: 'Bob' } }],
        error: null,
      })
      const linkBuilder = createQueryBuilder({ data: null, error: null })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: insertBuilder,
          tracking_contexts: [contextBuilder, namesBuilder],
          gift_recipients: linkBuilder,
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, addGift } = useGifts(RECIPIENT_ID)

      await addGift({ name: 'Bike', cost: 100 }, [{ recipientId: OTHER_RECIPIENT_ID, allocation: 100 }])

      expect(gifts.value).toEqual([])
    })

    it('surfaces a check-constraint error from the gifts insert via addError without throwing', async () => {
      const insertBuilder = createQueryBuilder({
        data: null,
        error: { message: 'new row for relation "gifts" violates check constraint "gifts_cost_check"' },
      })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: insertBuilder,
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { addError, addGift } = useGifts(RECIPIENT_ID)

      const result = await addGift(
        { name: 'Bad Gift', cost: -5 },
        [{ recipientId: RECIPIENT_ID, allocation: -5 }],
      )

      expect(result).toBe(null)
      expect(addError.value).toBe(
        'new row for relation "gifts" violates check constraint "gifts_cost_check"',
      )
    })

    it('deletes the created gift when resolving recipient contexts fails, to avoid an orphaned row', async () => {
      const insertBuilder = createQueryBuilder({
        data: { id: 'g-orphan', name: 'Bike', cost: 100 },
        error: null,
      })
      const failingContextBuilder = createQueryBuilder({
        data: null,
        error: { message: 'context lookup failed' },
      })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: insertBuilder,
          tracking_contexts: [failingContextBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { addError, addGift } = useGifts(RECIPIENT_ID)

      const result = await addGift(
        { name: 'Bike', cost: 100 },
        [{ recipientId: RECIPIENT_ID, allocation: 100 }],
      )

      expect(result).toBe(null)
      expect(addError.value).toBe('context lookup failed')
      expect(insertBuilder.delete).toHaveBeenCalled()
      expect(insertBuilder.eq).toHaveBeenCalledWith('id', 'g-orphan')
    })

    it('deletes the created gift when the gift_recipients insert fails, to avoid an orphaned row', async () => {
      const insertBuilder = createQueryBuilder({
        data: { id: 'g-orphan2', name: 'Bike', cost: 100 },
        error: null,
      })
      const contextBuilder = createQueryBuilder({ data: { id: CONTEXT_ID }, error: null })
      const linkBuilder = createQueryBuilder({
        data: null,
        error: { message: 'link insert failed' },
      })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: insertBuilder,
          tracking_contexts: [contextBuilder],
          gift_recipients: linkBuilder,
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { addError, addGift } = useGifts(RECIPIENT_ID)

      const result = await addGift(
        { name: 'Bike', cost: 100 },
        [{ recipientId: RECIPIENT_ID, allocation: 100 }],
      )

      expect(result).toBe(null)
      expect(addError.value).toBe('link insert failed')
      expect(insertBuilder.delete).toHaveBeenCalled()
      expect(insertBuilder.eq).toHaveBeenCalledWith('id', 'g-orphan2')
    })
  })

  describe('updateGift', () => {
    it('sets updateError and makes no network call when giftRecipients is empty', async () => {
      const { useGifts } = await import('../../src/composables/useGifts')
      const { updateError, updateGift } = useGifts(RECIPIENT_ID)

      const result = await updateGift('g1', { cost: 20 }, [])

      expect(result).toBe(null)
      expect(updateError.value).toBe('A gift must have at least one recipient')
      expect(mockFrom).not.toHaveBeenCalled()
    })

    it('sets updateError and makes no network call when allocations do not sum to cost', async () => {
      const { useGifts } = await import('../../src/composables/useGifts')
      const { updateError, updateGift } = useGifts(RECIPIENT_ID)

      const result = await updateGift(
        'g1',
        { cost: 100 },
        [{ recipientId: RECIPIENT_ID, allocation: 10 }],
      )

      expect(result).toBe(null)
      expect(updateError.value).toBe("Recipient allocations must add up to the gift's cost")
      expect(mockFrom).not.toHaveBeenCalled()
    })

    it('updates the gift row, snapshots then deletes the old gift_recipients set, and inserts the new one', async () => {
      const updateBuilder = createQueryBuilder({
        data: { id: 'g1', name: 'Lego', cost: 20, status: 'Purchased' },
        error: null,
      })
      const previousRowsBuilder = createQueryBuilder({
        data: [{ gift_id: 'g1', tracking_context_id: CONTEXT_ID, allocation: 20 }],
        error: null,
      })
      const deleteBuilder = createQueryBuilder({ data: null, error: null })
      const contextBuilder = createQueryBuilder({ data: { id: CONTEXT_ID }, error: null })
      const insertBuilder = createQueryBuilder({ data: null, error: null })
      const namesBuilder = createQueryBuilder({
        data: [{ id: CONTEXT_ID, recipient: { id: RECIPIENT_ID, name: 'Alice' } }],
        error: null,
      })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: updateBuilder,
          gift_recipients: [previousRowsBuilder, deleteBuilder, insertBuilder],
          tracking_contexts: [contextBuilder, namesBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { updateError, updateGift } = useGifts(RECIPIENT_ID)

      const result = await updateGift(
        'g1',
        { cost: 20 },
        [{ recipientId: RECIPIENT_ID, allocation: 20 }],
      )

      expect(updateBuilder.update).toHaveBeenCalledWith({ cost: 20 })
      expect(updateBuilder.eq).toHaveBeenCalledWith('id', 'g1')
      expect(previousRowsBuilder.select).toHaveBeenCalledWith(
        'gift_id, tracking_context_id, allocation',
      )
      expect(previousRowsBuilder.eq).toHaveBeenCalledWith('gift_id', 'g1')
      expect(deleteBuilder.delete).toHaveBeenCalled()
      expect(deleteBuilder.eq).toHaveBeenCalledWith('gift_id', 'g1')
      expect(insertBuilder.insert).toHaveBeenCalledWith([
        { gift_id: 'g1', tracking_context_id: CONTEXT_ID, allocation: 20 },
      ])
      expect(updateError.value).toBe(null)
      expect(result).toEqual({
        id: 'g1',
        name: 'Lego',
        cost: 20,
        status: 'Purchased',
        allocation: 20,
        recipients: [{ id: RECIPIENT_ID, name: 'Alice', allocation: 20 }],
      })
    })

    it('restores the previous gift_recipients set when resolving new recipient contexts fails', async () => {
      const updateBuilder = createQueryBuilder({
        data: { id: 'g1', name: 'Lego', cost: 20, status: 'Purchased' },
        error: null,
      })
      const previousRowsBuilder = createQueryBuilder({
        data: [{ gift_id: 'g1', tracking_context_id: CONTEXT_ID, allocation: 20 }],
        error: null,
      })
      const deleteBuilder = createQueryBuilder({ data: null, error: null })
      const restoreBuilder = createQueryBuilder({ data: null, error: null })
      const failingContextBuilder = createQueryBuilder({
        data: null,
        error: { message: 'context lookup failed' },
      })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: updateBuilder,
          gift_recipients: [previousRowsBuilder, deleteBuilder, restoreBuilder],
          tracking_contexts: [failingContextBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { updateError, updateGift } = useGifts(RECIPIENT_ID)

      const result = await updateGift(
        'g1',
        { cost: 20 },
        [{ recipientId: OTHER_RECIPIENT_ID, allocation: 20 }],
      )

      expect(result).toBe(null)
      expect(updateError.value).toBe('context lookup failed')
      expect(deleteBuilder.delete).toHaveBeenCalled()
      expect(restoreBuilder.insert).toHaveBeenCalledWith([
        { gift_id: 'g1', tracking_context_id: CONTEXT_ID, allocation: 20 },
      ])
    })

    it('restores the previous gift_recipients set when the new insert fails', async () => {
      const updateBuilder = createQueryBuilder({
        data: { id: 'g1', name: 'Lego', cost: 20, status: 'Purchased' },
        error: null,
      })
      const previousRowsBuilder = createQueryBuilder({
        data: [{ gift_id: 'g1', tracking_context_id: CONTEXT_ID, allocation: 20 }],
        error: null,
      })
      const deleteBuilder = createQueryBuilder({ data: null, error: null })
      const contextBuilder = createQueryBuilder({ data: { id: OTHER_CONTEXT_ID }, error: null })
      const failingInsertBuilder = createQueryBuilder({
        data: null,
        error: { message: 'insert failed' },
      })
      const restoreBuilder = createQueryBuilder({ data: null, error: null })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: updateBuilder,
          gift_recipients: [previousRowsBuilder, deleteBuilder, failingInsertBuilder, restoreBuilder],
          tracking_contexts: [contextBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { updateError, updateGift } = useGifts(RECIPIENT_ID)

      const result = await updateGift(
        'g1',
        { cost: 20 },
        [{ recipientId: OTHER_RECIPIENT_ID, allocation: 20 }],
      )

      expect(result).toBe(null)
      expect(updateError.value).toBe('insert failed')
      expect(failingInsertBuilder.insert).toHaveBeenCalledWith([
        { gift_id: 'g1', tracking_context_id: OTHER_CONTEXT_ID, allocation: 20 },
      ])
      expect(restoreBuilder.insert).toHaveBeenCalledWith([
        { gift_id: 'g1', tracking_context_id: CONTEXT_ID, allocation: 20 },
      ])
    })

    it('validates allocations against the cached gift cost when fields.cost is not provided', async () => {
      const contextBuilderInit = mockContextLookup()
      const ownRows = [
        {
          allocation: 20,
          gift: { id: 'g1', name: 'Lego', status: 'Purchased', cost: 20, year: CURRENT_YEAR },
        },
      ]
      const ownBuilder = createQueryBuilder({ data: ownRows, error: null })
      const sharedBuilder = createQueryBuilder({
        data: [
          {
            gift_id: 'g1',
            allocation: 20,
            tracking_context: { recipient: { id: RECIPIENT_ID, name: 'Alice' } },
          },
        ],
        error: null,
      })

      mockFrom.mockImplementation(
        routeFrom({
          tracking_contexts: contextBuilderInit,
          gift_recipients: [ownBuilder, sharedBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, fetchGifts, updateError, updateGift } = useGifts(RECIPIENT_ID)

      await fetchGifts()
      expect(gifts.value[0].cost).toBe(20)

      mockFrom.mockReset()

      const result = await updateGift(
        'g1',
        { status: 'Wrapped' },
        [{ recipientId: RECIPIENT_ID, allocation: 999 }],
      )

      expect(result).toBe(null)
      expect(updateError.value).toBe("Recipient allocations must add up to the gift's cost")
      expect(mockFrom).not.toHaveBeenCalled()
    })

    it('removes the gift from rawGifts when this instance\'s own recipient is dropped from giftRecipients', async () => {
      const contextBuilderInit = mockContextLookup()
      const ownRows = [
        { allocation: 20, gift: { id: 'g1', name: 'Lego', status: 'Purchased', year: CURRENT_YEAR } },
      ]
      const ownBuilder = createQueryBuilder({ data: ownRows, error: null })
      const sharedBuilder = createQueryBuilder({
        data: [
          {
            gift_id: 'g1',
            allocation: 20,
            tracking_context: { recipient: { id: RECIPIENT_ID, name: 'Alice' } },
          },
        ],
        error: null,
      })

      mockFrom.mockImplementation(
        routeFrom({
          tracking_contexts: contextBuilderInit,
          gift_recipients: [ownBuilder, sharedBuilder],
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { gifts, fetchGifts, updateGift } = useGifts(RECIPIENT_ID)

      await fetchGifts()
      expect(gifts.value.map((g) => g.id)).toEqual(['g1'])

      const updateBuilder = createQueryBuilder({
        data: { id: 'g1', name: 'Lego', status: 'Purchased', cost: 20 },
        error: null,
      })
      const previousRowsBuilder = createQueryBuilder({
        data: [{ gift_id: 'g1', tracking_context_id: CONTEXT_ID, allocation: 20 }],
        error: null,
      })
      const deleteBuilder = createQueryBuilder({ data: null, error: null })
      const contextBuilder = createQueryBuilder({ data: { id: OTHER_CONTEXT_ID }, error: null })
      const insertBuilder = createQueryBuilder({ data: null, error: null })
      const namesBuilder = createQueryBuilder({
        data: [{ id: OTHER_CONTEXT_ID, recipient: { id: OTHER_RECIPIENT_ID, name: 'Bob' } }],
        error: null,
      })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: updateBuilder,
          gift_recipients: [previousRowsBuilder, deleteBuilder, insertBuilder],
          tracking_contexts: [contextBuilder, namesBuilder],
        }),
      )

      await updateGift(
        'g1',
        { cost: 20 },
        [{ recipientId: OTHER_RECIPIENT_ID, allocation: 20 }],
      )

      expect(gifts.value).toEqual([])
    })

    it('surfaces a gifts update error via updateError without throwing', async () => {
      const updateBuilder = createQueryBuilder({
        data: null,
        error: { message: 'new row for relation "gifts" violates check constraint "gifts_cost_check"' },
      })

      mockFrom.mockImplementation(
        routeFrom({
          gifts: updateBuilder,
        }),
      )

      const { useGifts } = await import('../../src/composables/useGifts')
      const { updateError, updateGift } = useGifts(RECIPIENT_ID)

      const result = await updateGift(
        'g1',
        { cost: -5 },
        [{ recipientId: RECIPIENT_ID, allocation: -5 }],
      )

      expect(result).toBe(null)
      expect(updateError.value).toBe(
        'new row for relation "gifts" violates check constraint "gifts_cost_check"',
      )
    })
  })

  describe('deleteGift', () => {
    it('calls delete scoped by eq("id", ...) on gifts, unchanged from before', async () => {
      const deleteBuilder = createQueryBuilder({ data: null, error: null })

      mockFrom.mockImplementation((table: string) => {
        if (table === 'gifts') return deleteBuilder
        throw new Error(`Unexpected table: ${table}`)
      })

      const { useGifts } = await import('../../src/composables/useGifts')
      const { deleteGift } = useGifts(RECIPIENT_ID)

      await deleteGift('g1')

      expect(deleteBuilder.delete).toHaveBeenCalled()
      expect(deleteBuilder.eq).toHaveBeenCalledWith('id', 'g1')
    })
  })
})
