import type { BadgeTone } from '@/components/ui/badge'
import type { OrderStatusKey } from '@/i18n/i18n-enum.gen'

/**
 * The badge tone for each order status — one map, shared by the list and the
 * order page, so a status reads the same colour wherever it appears.
 *
 * Only the fill is tinted. The label stays the theme's foreground: tinted
 * lettering on a tinted fill measured 4.33:1 (teal) and 3.62:1 (orange) against
 * a 4.5:1 requirement, while the one pill that passed was the grey one whose
 * text was ordinary text colour. Keeping every fill keeps all of the colour
 * coding a reader scans by and gives up only the tinted lettering, which was
 * never the thing carrying the meaning. See `Badge`.
 */
export const ORDER_STATUS_TONE: Record<OrderStatusKey, BadgeTone> = {
  pending: 'neutral',
  paid: 'success',
  payment_failed: 'danger',
  shipped: 'info',
  cancelled: 'warning',
  refunded: 'violet',
}

export const orderStatusTone = (status: string): BadgeTone =>
  ORDER_STATUS_TONE[status as OrderStatusKey] ?? 'neutral'
