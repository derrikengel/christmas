import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createQueryBuilder } from '../helpers/supabaseQueryBuilder.js'

const mockFrom = vi.fn()

vi.mock('../../src/lib/supabase.js', () => ({
  supabase: {
    from: (...args) => mockFrom(...args),
  },
}))

describe('useTrackingContexts', () => {
  beforeEach(() => {
    vi.resetModules()
    mockFrom.mockReset()
  })

  it('getContextIdForRecipient returns the id from a successful query', async () => {
    const builder = createQueryBuilder({ data: { id: 'ctx-1' }, error: null })
    mockFrom.mockReturnValue(builder)

    const { useTrackingContexts } = await import('../../src/composables/useTrackingContexts.js')
    const { getContextIdForRecipient } = useTrackingContexts()

    const result = await getContextIdForRecipient('recipient-1')

    expect(mockFrom).toHaveBeenCalledWith('tracking_contexts')
    expect(builder.select).toHaveBeenCalledWith('id')
    expect(builder.eq).toHaveBeenCalledWith('recipient_id', 'recipient-1')
    expect(builder.single).toHaveBeenCalled()
    expect(result).toEqual({ id: 'ctx-1', error: null })
  })

  it('surfaces the error shape instead of throwing when the query fails', async () => {
    const builder = createQueryBuilder({ data: null, error: { message: 'No context found' } })
    mockFrom.mockReturnValue(builder)

    const { useTrackingContexts } = await import('../../src/composables/useTrackingContexts.js')
    const { getContextIdForRecipient } = useTrackingContexts()

    await expect(getContextIdForRecipient('recipient-1')).resolves.toEqual({
      id: null,
      error: 'No context found',
    })
  })
})
