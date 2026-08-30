import { ref, computed } from 'vue'
import { supabase } from '../lib/supabase'
import { useTrackingContexts } from './useTrackingContexts'
import { allocationsWithinTolerance } from '../lib/giftAllocations'
import type { Database } from '../lib/database.types'

type GiftRow = Database['public']['Tables']['gifts']['Row']
export type GiftInsert = Database['public']['Tables']['gifts']['Insert']
export type GiftUpdate = Database['public']['Tables']['gifts']['Update']
type GiftRecipientInsert = Database['public']['Tables']['gift_recipients']['Insert']

export interface GiftRecipientSummary {
  id: string
  name: string | null
  allocation: number | null
}

export interface GiftRecipientInput {
  recipientId: string
  allocation: number | null
}

export type Gift = GiftRow & {
  allocation: number | null
  recipients: GiftRecipientSummary[]
}

// Shapes for embedded-relation selects. Hand-described because the hand-authored Database type
// (see database.types.ts) has no relationship metadata for postgrest-js to infer these
// automatically — asserted via `.returns<T>()`, Supabase's own documented API for overriding an
// otherwise-unresolvable query result type, rather than an `any` cast.
interface OwnGiftRow {
  allocation: number | null
  gift: GiftRow
}

interface SharedGiftRow {
  gift_id: string
  allocation: number | null
  tracking_context: { recipient: { id: string; name: string } | null } | null
}

interface ContextWithRecipientRow {
  id: string
  recipient: { id: string; name: string } | null
}

type PreviousGiftRecipientRow = Pick<GiftRecipientInsert, 'gift_id' | 'tracking_context_id' | 'allocation'>

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback
}

export function useGifts(recipientId: string) {
  const rawGifts = ref<Gift[]>([])
  const fetchLoading = ref(false)
  const fetchError = ref<string | null>(null)
  const addLoading = ref(false)
  const addError = ref<string | null>(null)
  const updateLoading = ref(false)
  const updateError = ref<string | null>(null)
  // The id of the gift currently being deleted (null when no delete is in flight) — tracked by id
  // rather than a single boolean so the Returns section and the active list, which share this
  // composable instance, don't both show "Deleting…" when only one row's delete is in flight.
  const deletingId = ref<string | null>(null)
  const deleteError = ref<string | null>(null)
  let cachedContextId: string | null = null

  const gifts = computed(() => rawGifts.value.filter((gift) => gift.status !== 'Return'))
  const returnedGifts = computed(() => rawGifts.value.filter((gift) => gift.status === 'Return'))

  const { getContextIdForRecipient } = useTrackingContexts()

  async function resolveContextId(): Promise<{ id: string | null; error: string | null }> {
    if (cachedContextId) {
      return { id: cachedContextId, error: null }
    }

    const { id, error: contextError } = await getContextIdForRecipient(recipientId)

    if (!contextError) {
      cachedContextId = id
    }

    return { id, error: contextError }
  }

  // Resolves a tracking_context_id for every entry in giftRecipients (via the existing
  // per-recipient lookup, run in parallel) so gift_recipients rows can be built. Returns
  // { rows, error } — rows is null when any lookup failed, with error set to the first message.
  async function resolveGiftRecipientRows(
    giftId: string,
    giftRecipients: GiftRecipientInput[],
  ): Promise<{ rows: GiftRecipientInsert[] | null; error: string | null }> {
    const contextResults = await Promise.all(
      giftRecipients.map((r) => getContextIdForRecipient(r.recipientId)),
    )

    const failed = contextResults.find((r) => r.error)
    if (failed) {
      return { rows: null, error: failed.error }
    }

    const rows = giftRecipients.map((r, i) => ({
      gift_id: giftId,
      tracking_context_id: contextResults[i].id as string,
      allocation: r.allocation,
    }))

    return { rows, error: null }
  }

  function validateGiftRecipients(
    giftRecipients: GiftRecipientInput[],
    cost: number | null | undefined,
  ): string | null {
    if (!giftRecipients || giftRecipients.length === 0) {
      return 'A gift must have at least one recipient'
    }

    if (!allocationsWithinTolerance(giftRecipients.map((r) => r.allocation), cost)) {
      return "Recipient allocations must add up to the gift's cost"
    }

    return null
  }

  // Resolves recipient display names for a set of tracking_context_ids. A failed lookup logs a
  // warning and returns an empty map rather than throwing — callers degrade to a null name
  // (e.g. no shared-gift badge) instead of failing the whole add/update over a display detail.
  async function resolveRecipientNamesByContextId(
    contextIds: string[],
  ): Promise<Record<string, string>> {
    const { data, error } = await supabase
      .from('tracking_contexts')
      .select('id, recipient:recipients(id, name)')
      .in('id', contextIds)
      .returns<ContextWithRecipientRow[]>()

    if (error) {
      console.warn('Failed to resolve recipient names:', error.message)
      return {}
    }

    return (data ?? []).reduce<Record<string, string>>((acc, row) => {
      if (row.recipient) {
        acc[row.id] = row.recipient.name
      }
      return acc
    }, {})
  }

  // Looks up each recipient's display name via their tracking_context_id (already resolved by
  // resolveGiftRecipientRows), so a freshly added/updated gift's `recipients` matches
  // fetchGifts()'s { id, name, allocation } shape immediately, rather than showing a blank name
  // in the UI (e.g. the shared-gift indicator) until the next fetch.
  async function attachRecipientNames(
    giftRecipients: GiftRecipientInput[],
    rows: GiftRecipientInsert[],
  ): Promise<GiftRecipientSummary[]> {
    const nameByContextId = await resolveRecipientNamesByContextId(
      rows.map((r) => r.tracking_context_id),
    )

    return giftRecipients.map((r, i) => ({
      id: r.recipientId,
      name: nameByContextId[rows[i].tracking_context_id] ?? null,
      allocation: r.allocation,
    }))
  }

  // Builds the { recipients, ownEntry, result } shape shared by addGift/updateGift's success
  // path — `ownEntry` is this instance's own entry in giftRecipients (or undefined if this
  // instance's recipient was removed from/never part of the gift), and `result` always carries
  // an `allocation` key (null when there's no ownEntry) so callers get a consistent shape.
  async function assembleGiftResult(
    gift: GiftRow,
    giftRecipients: GiftRecipientInput[],
    rows: GiftRecipientInsert[],
  ): Promise<{ ownEntry: GiftRecipientInput | undefined; result: Gift }> {
    const recipients = await attachRecipientNames(giftRecipients, rows)
    const ownEntry = giftRecipients.find((r) => r.recipientId === recipientId)
    const result: Gift = {
      ...gift,
      allocation: ownEntry ? ownEntry.allocation : null,
      recipients,
    }

    return { ownEntry, result }
  }

  async function fetchGifts() {
    fetchLoading.value = true
    try {
      const { id: contextId, error: contextError } = await resolveContextId()

      if (contextError) {
        fetchError.value = contextError
        return
      }

      // "current year" per CLAUDE.md's Year model — this slice hardcodes it to the system
      // clock; real year-switching is a later increment (see ROADMAP.md). Filtered in the
      // query itself (via the !inner embed) rather than client-side, so a household's growing
      // multi-year gift history is never fetched in full on every call.
      const currentYear = new Date().getFullYear()

      const { data: ownRows, error: ownError } = await supabase
        .from('gift_recipients')
        .select('allocation, gift:gifts!inner(*)')
        .eq('tracking_context_id', contextId as string)
        .eq('gift.year', currentYear)
        .returns<OwnGiftRow[]>()

      if (ownError) {
        fetchError.value = ownError.message
        return
      }

      const rows = ownRows ?? []
      const giftIds = rows.map((row) => row.gift.id)

      let recipientsByGiftId: Record<string, GiftRecipientSummary[]> = {}

      if (giftIds.length > 0) {
        const { data: sharedRows, error: sharedError } = await supabase
          .from('gift_recipients')
          .select(
            'gift_id, allocation, tracking_context:tracking_contexts(recipient:recipients(id, name))',
          )
          .in('gift_id', giftIds)
          .returns<SharedGiftRow[]>()

        if (sharedError) {
          fetchError.value = sharedError.message
          return
        }

        recipientsByGiftId = (sharedRows ?? []).reduce<Record<string, GiftRecipientSummary[]>>(
          (acc, row) => {
            const recipient = row.tracking_context?.recipient
            if (!recipient) {
              return acc
            }
            const list = acc[row.gift_id] ?? []
            list.push({ id: recipient.id, name: recipient.name, allocation: row.allocation })
            acc[row.gift_id] = list
            return acc
          },
          {},
        )
      }

      rawGifts.value = rows.map((row) => ({
        ...row.gift,
        allocation: row.allocation,
        recipients: recipientsByGiftId[row.gift.id] ?? [],
      }))
      fetchError.value = null
    } catch (e: unknown) {
      fetchError.value = errorMessage(e, 'Failed to fetch gifts')
    } finally {
      fetchLoading.value = false
    }
  }

  async function addGift(
    fields: GiftInsert,
    giftRecipients: GiftRecipientInput[],
  ): Promise<Gift | null> {
    addLoading.value = true
    try {
      const validationError = validateGiftRecipients(giftRecipients, fields.cost)
      if (validationError) {
        addError.value = validationError
        return null
      }

      const { data: gift, error: giftError } = await supabase
        .from('gifts')
        .insert(fields)
        .select()
        .single()

      if (giftError) {
        addError.value = giftError.message
        return null
      }

      const { rows, error: contextError } = await resolveGiftRecipientRows(gift.id, giftRecipients)

      if (contextError || !rows) {
        addError.value = contextError
        // Best-effort cleanup: the gift row was created but has no recipients linked to it and
        // never will (context resolution failed) — remove it rather than leave it as permanent,
        // invisible garbage (every list query goes through gift_recipients).
        await supabase.from('gifts').delete().eq('id', gift.id)
        return null
      }

      const { error: linkError } = await supabase.from('gift_recipients').insert(rows)

      if (linkError) {
        addError.value = linkError.message
        // Same best-effort cleanup as above — the gift_recipients insert failed, so this gift
        // would otherwise be orphaned with no recipients.
        await supabase.from('gifts').delete().eq('id', gift.id)
        return null
      }

      const { ownEntry, result: giftWithRecipients } = await assembleGiftResult(
        gift,
        giftRecipients,
        rows,
      )

      if (ownEntry) {
        rawGifts.value = [...rawGifts.value, giftWithRecipients]
      }

      addError.value = null
      return giftWithRecipients
    } catch (e: unknown) {
      addError.value = errorMessage(e, 'Failed to add gift')
      return null
    } finally {
      addLoading.value = false
    }
  }

  async function updateGift(
    id: string,
    fields: GiftUpdate,
    giftRecipients: GiftRecipientInput[],
  ): Promise<Gift | null> {
    updateLoading.value = true
    try {
      const cachedCost = rawGifts.value.find((g) => g.id === id)?.cost
      const effectiveCost = fields.cost !== undefined ? fields.cost : cachedCost

      const validationError = validateGiftRecipients(giftRecipients, effectiveCost)
      if (validationError) {
        updateError.value = validationError
        return null
      }

      const { data: gift, error: giftError } = await supabase
        .from('gifts')
        .update(fields)
        .eq('id', id)
        .select()
        .single()

      if (giftError) {
        updateError.value = giftError.message
        return null
      }

      // Snapshot the current recipient set before replacing it, so a failure partway through
      // the replace can restore it instead of leaving the gift linked to nobody.
      const { data: previousRows, error: previousRowsError } = await supabase
        .from('gift_recipients')
        .select('gift_id, tracking_context_id, allocation')
        .eq('gift_id', id)
        .returns<PreviousGiftRecipientRow[]>()

      if (previousRowsError) {
        updateError.value = previousRowsError.message
        return null
      }

      const { error: deleteError } = await supabase
        .from('gift_recipients')
        .delete()
        .eq('gift_id', id)

      if (deleteError) {
        updateError.value = deleteError.message
        return null
      }

      const { rows, error: contextError } = await resolveGiftRecipientRows(id, giftRecipients)

      if (contextError || !rows) {
        updateError.value = contextError
        if (previousRows && previousRows.length > 0) {
          await supabase.from('gift_recipients').insert(previousRows)
        }
        return null
      }

      const { error: linkError } = await supabase.from('gift_recipients').insert(rows)

      if (linkError) {
        updateError.value = linkError.message
        if (previousRows && previousRows.length > 0) {
          await supabase.from('gift_recipients').insert(previousRows)
        }
        return null
      }

      const { ownEntry, result } = await assembleGiftResult(gift, giftRecipients, rows)

      if (ownEntry) {
        rawGifts.value = rawGifts.value.map((g) => (g.id === id ? result : g))
      } else {
        rawGifts.value = rawGifts.value.filter((g) => g.id !== id)
      }

      updateError.value = null
      return result
    } catch (e: unknown) {
      updateError.value = errorMessage(e, 'Failed to update gift')
      return null
    } finally {
      updateLoading.value = false
    }
  }

  async function deleteGift(id: string) {
    deletingId.value = id
    try {
      const { error: supabaseError } = await supabase.from('gifts').delete().eq('id', id)

      if (supabaseError) {
        deleteError.value = supabaseError.message
        return
      }

      rawGifts.value = rawGifts.value.filter((gift) => gift.id !== id)
      deleteError.value = null
    } catch (e: unknown) {
      deleteError.value = errorMessage(e, 'Failed to delete gift')
    } finally {
      deletingId.value = null
    }
  }

  return {
    gifts,
    returnedGifts,
    fetchLoading,
    fetchError,
    addLoading,
    addError,
    updateLoading,
    updateError,
    deletingId,
    deleteError,
    fetchGifts,
    addGift,
    updateGift,
    deleteGift,
  }
}
