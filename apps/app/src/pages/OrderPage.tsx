import { useState, type FC } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { QueryErrorCard } from '@/components/QueryErrorCard'
import { DamagePhoto } from '@/components/DamagePhoto'
import { PackingProgress } from '@/components/PackingProgress'
import { orderStatusTone } from '@/lib/status-color'
import { usePikkuQuery, usePikkuMutation } from '@sdk/api/pikku-react-query.gen'
import { m, asI18n } from '@/i18n/messages'
import { orderStatus } from '@/i18n/i18n-enum.gen'
import type { OrderStatusKey } from '@/i18n/i18n-enum.gen'
import { useLocale } from '@/i18n/config'

const money = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(cents / 100)

type Props = { orderId: string }

/**
 * One order, and the only thing a customer ever wants to do to one.
 *
 * `getOrder` and `cancelOrder` were both wired and unreachable: the orders list
 * showed a row and opened nothing, so a shopper could see that they had bought
 * something and could neither read what was in it nor change their mind.
 */
export const OrderPage: FC<Props> = ({ orderId }) => {
  useLocale()
  // @snippet start ft-rpc-react
  const order = usePikkuQuery('getOrder', { orderId })
  const cancelOrder = usePikkuMutation('cancelOrder')
  // @snippet end ft-rpc-react
  // Refunding is a different act from cancelling: cancelling stops an order that
  // has not shipped, refunding returns money for one that has. `requestRefund`
  // is the shopper's way in: it admits the order's owner (or support) and starts
  // the refund workflow — check eligibility, then issue.
  const requestRefund = usePikkuMutation('requestRefund')
  const [failed, setFailed] = useState(false)

  if (order.isLoading) return <Skeleton className="h-60 max-w-3xl rounded-lg" />
  if (order.isError) {
    return <QueryErrorCard error={order.error} onRetry={() => void order.refetch()} />
  }

  const data = order.data!
  const cancellable = data.status === 'pending' || data.status === 'paid'
  // Only money that was actually taken can be given back. The workflow checks
  // this again server-side — this only decides whether to offer the button.
  const refundable = data.status === 'paid' || data.status === 'shipped'
  // Damage is something you find when the parcel arrives, so the report is only
  // offered once the order has left the warehouse.
  const arrived = data.status === 'shipped' || data.status === 'refunded'
  const address = data.shippingAddress as Record<string, string>
  const addressLine = [address.line1, address.line2, address.city, address.postcode, address.country]
    .filter(Boolean)
    .join(', ')

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link
        to="/app/orders"
        className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {m.order__back()}
      </Link>

      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.75rem] leading-tight font-[650] tracking-[-0.02em] sm:text-[1.875rem]">
          {m.order__title({ ref: data.orderId.slice(0, 8) })}
        </h1>
        <Badge size="lg" tone={orderStatusTone(data.status)}>
          {orderStatus[data.status as OrderStatusKey]?.() ?? asI18n(data.status)}
        </Badge>
      </header>

      {failed && <Alert tone="danger">{m.order__cancel_failed()}</Alert>}

      <Card className="flex flex-col gap-3 p-5">
        <ul className="flex flex-col gap-2.5">
          {data.items.map((line) => (
            <li key={line.itemId} className="flex items-baseline justify-between gap-4 text-sm">
              <span className="min-w-0">{asI18n(String(`${line.quantity} × ${line.name}`))}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {asI18n(money(line.lineTotalCents))}
              </span>
            </li>
          ))}
        </ul>
        <Separator />
        <div className="flex items-baseline justify-between gap-4">
          <span className="font-semibold">{m.order__total()}</span>
          <span className="text-lg font-bold tabular-nums">{asI18n(money(data.totalCents))}</span>
        </div>
        <Separator />
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold">{m.order__shipping()}</p>
          <p className="text-sm text-muted-foreground">{asI18n(addressLine)}</p>
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-5">
        <CardTitle>{m.order__prep_title()}</CardTitle>
        <PackingProgress orderId={orderId} />
      </Card>

      {arrived && (
        <Card className="flex flex-col gap-3 p-5">
          <CardTitle>{m.order__damage_title()}</CardTitle>
          <DamagePhoto orderId={orderId} />
        </Card>
      )}

      {(refundable || cancellable) && (
        <div className="flex flex-wrap gap-2">
          {refundable && (
            <Button
              variant="outline"
              loading={requestRefund.isPending}
              onClick={() =>
                requestRefund
                  .mutateAsync({ orderId, reason: 'requested_by_customer' })
                  .then(() => order.refetch())
                  .catch(() => setFailed(true))
              }
            >
              {m.order__refund()}
            </Button>
          )}
          {cancellable && (
            <Button
              variant="ghost-destructive"
              loading={cancelOrder.isPending}
              onClick={() =>
                cancelOrder
                  .mutateAsync({ orderId })
                  .then(() => order.refetch())
                  .catch(() => setFailed(true))
              }
            >
              {m.order__cancel()}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
