import { supabase } from '../lib/supabase'

export interface TrackingContextLookupResult {
  id: string | null
  error: string | null
}

// Internal plumbing only — "Tracking Context" is schema/architecture vocabulary
// (see CLAUDE.md). Nothing in src/components/ should import this directly;
// only data-access composables (useGifts.ts, future Idea/Budget composables) should.
async function getContextIdForRecipient(recipientId: string): Promise<TrackingContextLookupResult> {
  try {
    // .single() assumes exactly one tracking context per recipient, true today because
    // this schema increment is single-owner only (see the migration's own comment). Once
    // collaborator sharing lands, a recipient can have more than one context visible to a
    // user, and this will need to disambiguate (e.g. accept an explicit contextId) instead.
    const { data, error } = await supabase
      .from('tracking_contexts')
      .select('id')
      .eq('recipient_id', recipientId)
      .single()

    if (error) {
      return { id: null, error: error.message }
    }

    return { id: data.id, error: null }
  } catch (e: unknown) {
    return { id: null, error: e instanceof Error ? e.message : 'Failed to look up tracking context' }
  }
}

export function useTrackingContexts() {
  return { getContextIdForRecipient }
}
