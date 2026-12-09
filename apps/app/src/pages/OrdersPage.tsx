import type { FC } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryErrorCard } from '@/components/QueryErrorCard'
import { orderStatusTone } from '@/lib/status-color'
import { usePikkuQuery } from '@sdk/api/pikku-react-query.gen'
import { m, asI18n } from '@/i18n/messages'
import { orderStatus } from '@/i18n/i18n-enum.gen'
import type { OrderStatusKey } from '@/i18n/i18n-enum.gen'
import { useLocale } from '@/i18n/config'

const money = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(cents / 100)

type Props = {
  /** Set immediately after checkout, so the receipt says the purchase worked. */
  justPlaced?: boolean
}

/**
 * Where an order goes after checkout.
 *
 * `listOrders` was wired and unreachable, so a completed purchase left no trace
 * a shopper could see. Landing here from the basket is what turns "the basket
 * emptied" into "the order exists".
 */
export const OrdersPage: FC<Props> = ({ justPlaced }) => {
  useLocale()
  // Poll briefly after a checkout. `startCheckout` returns as soon as the
  // workflow is queued, so the order genuinely does not exist yet for a moment —
  // showing "no orders" to somebody who just paid would be the worst possible
  // moment to be technically accurate.
  const orders = usePikkuQuery(
    'listOrders',
    { limit: 20, offset: 0 },
    justPlaced ? { refetchInterval: 750 } : undefined,
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={m.orders__title()} description={m.orders__subtitle()} />

      {justPlaced && <Alert tone="success">{m.orders__just_placed()}</Alert>}

      {orders.isError ? (
        <QueryErrorCard error={orders.error} onRetry={() => void orders.refetch()} />
      ) : orders.isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : (orders.data ?? []).length === 0 ? (
        <Card className="flex flex-col items-center gap-1 px-6 py-12 text-center">
          <p className="font-semibold">{m.orders__empty_title()}</p>
          <p className="text-sm text-muted-foreground">{m.orders__empty_hint()}</p>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-start text-xs text-muted-foreground">
                <th scope="col" className="px-3 sm:px-4 py-2.5 text-start font-medium">
                  {m.orders__col_order()}
                </th>
                <th scope="col" className="px-3 sm:px-4 py-2.5 text-start font-medium">
                  {m.orders__col_status()}
                </th>
                <th scope="col" className="px-3 sm:px-4 py-2.5 text-end font-medium">
                  {m.orders__col_total()}
                </th>
                <th scope="col" className="w-0 px-3 sm:px-4 py-2.5">
                  <span className="sr-only">{m.order__view()}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(orders.data ?? []).map((order) => (
                <tr
                  key={order.orderId}
                  className="group relative border-b transition-colors last:border-b-0 hover:bg-muted/60"
                >
                  <td className="px-3 sm:px-4 py-3 font-mono text-[0.8125rem]">
                    {asI18n(order.orderId.slice(0, 8))}
                  </td>
                  <td className="px-3 sm:px-4 py-3">
                    <Badge tone={orderStatusTone(order.status)}>
                      {orderStatus[order.status as OrderStatusKey]()}
                    </Badge>
                  </td>
                  <td className="px-3 sm:px-4 py-3 text-end font-semibold tabular-nums">
                    {asI18n(money(order.totalCents))}
                  </td>
                  <td className="px-3 sm:px-4 py-3 text-end">
                    {/* The link covers the row (its ::after fills the relative <tr>),
                        so the whole row opens the order while the link stays the
                        one focusable, nameable target. */}
                    <Link
                      to="/app/orders/$orderId"
                      params={{ orderId: order.orderId }}
                      className="inline-flex items-center gap-1 rounded-sm align-middle text-[0.8125rem] font-medium text-muted-foreground outline-none group-hover:text-foreground after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-ring/40"
                    >
                      <span className="max-sm:sr-only">{m.order__view()}</span>
                      <ChevronRight aria-hidden className="size-3.5 rtl:rotate-180" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
