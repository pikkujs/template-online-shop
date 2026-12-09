import { useState, type FC } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { TextField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavigate } from '@tanstack/react-router'
import { QueryErrorCard } from '@/components/QueryErrorCard'
import { usePikkuQuery, usePikkuMutation } from '@sdk/api/pikku-react-query.gen'
import { AgentChat } from '@/components/AgentChat'
import { m, asI18n } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'

const money = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(cents / 100)

/**
 * The other half of the catalogue.
 *
 * `addToBasket` wrote into a basket that had no screen, so a shopper could put
 * things in and never see them again — while `getBasket`, `removeFromBasket`
 * and the whole checkout workflow sat wired and unreachable. The address form is here rather
 * than on a separate step because a basket with one item does not deserve a
 * checkout funnel; the whole transaction is one screen and one button.
 */
export const BasketPage: FC = () => {
  useLocale()
  const navigate = useNavigate()

  const basket = usePikkuQuery('getBasket', {})
  const session = usePikkuQuery('getSession', {})
  const removeFromBasket = usePikkuMutation('removeFromBasket')
  // The workflow, not the direct write. `createOrder` records an order;
  // `startCheckout` validates the basket, charges the card, records the order
  // and finalises it — the path this template actually models, and the one
  // whose eight steps had never run outside a unit of code nobody called.
  const startCheckout = usePikkuMutation('startCheckout')

  const [address, setAddress] = useState({
    line1: '12 Fenchurch Row',
    line2: '',
    city: 'London',
    postcode: 'EC3M 5BN',
    country: 'GB',
  })
  const [failed, setFailed] = useState(false)

  const checkout = async () => {
    setFailed(false)
    try {
      await startCheckout.mutateAsync({
        basketId: basket.data!.basketId,
        userId: session.data!.userId,
        shippingAddress: {
          line1: address.line1,
          city: address.city,
          postcode: address.postcode,
          country: address.country,
        },
      })
      // The order is the receipt, so send them to it rather than leaving them
      // on an emptied basket wondering whether anything happened.
      await navigate({ to: '/app/orders', search: { placed: true } })
    } catch {
      setFailed(true)
    }
  }

  const items = basket.data?.items ?? []

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={m.basket__title()} description={m.basket__subtitle()} />

      {basket.isError ? (
        <QueryErrorCard error={basket.error} onRetry={() => void basket.refetch()} />
      ) : basket.isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-1 px-6 py-12 text-center">
          <p className="font-semibold">{m.basket__empty_title()}</p>
          <p className="text-sm text-muted-foreground">{m.basket__empty_hint()}</p>
        </Card>
      ) : (
        // Three regions, placed by the grid: on a phone the address and checkout
        // follow the lines directly, with the help chat last; from `lg` the
        // checkout moves to its own column beside both.
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <Card asChild className="lg:col-start-1 lg:row-start-1">
            <ul className="divide-y">
              {items.map((line) => (
                <li key={line.basketItemId} className="flex items-start justify-between gap-4 p-4">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-sm font-semibold">{asI18n(line.name)}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {m.basket__each({ price: money(line.priceCents) })}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <p className="font-[650] tabular-nums">{asI18n(money(line.lineTotalCents))}</p>
                    <Button
                      size="xs"
                      variant="ghost-destructive"
                      className="-me-2.5"
                      loading={
                        removeFromBasket.isPending &&
                        removeFromBasket.variables?.itemId === line.itemId
                      }
                      onClick={() =>
                        removeFromBasket
                          .mutateAsync({ basketId: basket.data!.basketId, itemId: line.itemId })
                          .then(() => basket.refetch())
                      }
                    >
                      {m.basket__remove()}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card
            asChild
            className="flex flex-col gap-4 p-5 lg:sticky lg:top-9 lg:col-start-2 lg:row-span-2 lg:row-start-1"
          >
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void checkout()
              }}
            >
              <CardTitle>{m.basket__where_title()}</CardTitle>
              <TextField
                label={m.basket__line1()}
                value={address.line1}
                autoComplete="address-line1"
                onChange={(e) => setAddress({ ...address, line1: e.currentTarget.value })}
              />
              <TextField
                label={m.basket__line2()}
                value={address.line2}
                autoComplete="address-line2"
                onChange={(e) => setAddress({ ...address, line2: e.currentTarget.value })}
              />
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label={m.basket__city()}
                  value={address.city}
                  autoComplete="address-level2"
                  onChange={(e) => setAddress({ ...address, city: e.currentTarget.value })}
                />
                <TextField
                  label={m.basket__postcode()}
                  value={address.postcode}
                  autoComplete="postal-code"
                  onChange={(e) => setAddress({ ...address, postcode: e.currentTarget.value })}
                />
              </div>

              <Separator className="my-1" />

              <div className="flex items-baseline justify-between">
                <span className="font-semibold">{m.basket__total()}</span>
                <span className="text-lg font-bold tabular-nums">
                  {asI18n(money(basket.data?.totalCents ?? 0))}
                </span>
              </div>

              {failed && <Alert tone="danger">{m.basket__checkout_failed()}</Alert>}

              <Button
                type="submit"
                size="lg"
                block
                loading={startCheckout.isPending}
                disabled={items.length === 0}
              >
                {startCheckout.isPending ? m.basket__checkout_pending() : m.basket__checkout()}
              </Button>
            </form>
          </Card>

          {/* `checkoutAssistant` reads the basket and delegates product
              questions to the shop assistant. It had no screen, so the one
              agent in the app that knew about checkout could not be asked. */}
          <Card className="flex flex-col gap-3 p-5 lg:col-start-1 lg:row-start-2">
            <CardTitle>{m.assistant__checkout_title()}</CardTitle>
            <AgentChat agent="checkout" />
          </Card>
        </div>
      )}
    </div>
  )
}
