// Hand-authored from the migrations in supabase/migrations/ (recipients_gifts_schema,
// recipients_gifts_schema_hardening, gift_recipients_split). Keep in sync with new migrations —
// regenerate via `supabase gen types typescript` instead once Docker/a live DB is available,
// since that also captures relationship metadata this file can't (see useGifts.ts).
//
// Every table declares `Relationships: []` — postgrest-js's GenericTable requires the field to
// exist (even empty) or every query on the client degrades to `never`. Leaving it empty means
// embedded-relation selects aren't auto-typed from FK metadata; those are asserted explicitly via
// `.returns<T>()` at the call site instead (see useGifts.ts).

export type GiftStatus =
  | 'Purchased'
  | 'Shipped'
  | 'Ready for pickup'
  | 'Received'
  | 'Wrapped'
  | 'Return'

export interface Database {
  public: {
    Tables: {
      recipients: {
        Row: {
          id: string
          owner_id: string
          name: string
          created_at: string
        }
        Insert: {
          id?: string
          owner_id?: string
          name: string
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          name?: string
          created_at?: string
        }
        Relationships: []
      }
      tracking_contexts: {
        Row: {
          id: string
          recipient_id: string
          owner_id: string
          created_at: string
        }
        Insert: {
          id?: string
          recipient_id: string
          owner_id?: string
          created_at?: string
        }
        Update: {
          id?: string
          recipient_id?: string
          owner_id?: string
          created_at?: string
        }
        Relationships: []
      }
      gifts: {
        Row: {
          id: string
          owner_id: string
          name: string
          cost: number | null
          store: string | null
          product_link: string | null
          status: GiftStatus
          shipment_tracking_link: string | null
          storage_location: string | null
          year: number
          created_at: string
        }
        Insert: {
          id?: string
          owner_id?: string
          name: string
          cost?: number | null
          store?: string | null
          product_link?: string | null
          status?: GiftStatus
          shipment_tracking_link?: string | null
          storage_location?: string | null
          year?: number
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          name?: string
          cost?: number | null
          store?: string | null
          product_link?: string | null
          status?: GiftStatus
          shipment_tracking_link?: string | null
          storage_location?: string | null
          year?: number
          created_at?: string
        }
        Relationships: []
      }
      gift_recipients: {
        Row: {
          id: string
          gift_id: string
          tracking_context_id: string
          allocation: number | null
          created_at: string
        }
        Insert: {
          id?: string
          gift_id: string
          tracking_context_id: string
          allocation?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          gift_id?: string
          tracking_context_id?: string
          allocation?: number | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}
