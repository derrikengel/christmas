import type { GiftStatus } from './database.types'

// Single source of truth for status color-coding — anywhere a gift status renders should read
// from this map rather than hand-picking classes, so the mapping stays consistent app-wide.
// Each status gets its own independent --status-* token (see style.css) rather than reusing an
// existing token like --primary or --destructive just because a color value happens to match
// today — a gift status's meaning is unrelated to the brand or a destructive-action color, so
// coupling them would mean an unrelated palette change could silently recolor gift statuses too.
export const GIFT_STATUS_BADGE_CLASS: Record<GiftStatus, string> = {
  Purchased: 'bg-status-purchased/10 text-status-purchased dark:bg-status-purchased/20',
  Shipped: 'bg-status-shipped/10 text-status-shipped dark:bg-status-shipped/20',
  'Ready for pickup':
    'bg-status-ready-for-pickup/10 text-status-ready-for-pickup dark:bg-status-ready-for-pickup/20',
  Received: 'bg-status-received/10 text-status-received dark:bg-status-received/20',
  Wrapped: 'bg-status-wrapped/10 text-status-wrapped dark:bg-status-wrapped/20',
  Return: 'bg-status-return/10 text-status-return dark:bg-status-return/20',
}

// Solid (non-tinted) fill for a small status dot, e.g. next to a status name in a select list —
// the /10-opacity badge classes above are too faint at that size to read as a color.
export const GIFT_STATUS_DOT_CLASS: Record<GiftStatus, string> = {
  Purchased: 'bg-status-purchased',
  Shipped: 'bg-status-shipped',
  'Ready for pickup': 'bg-status-ready-for-pickup',
  Received: 'bg-status-received',
  Wrapped: 'bg-status-wrapped',
  Return: 'bg-status-return',
}
