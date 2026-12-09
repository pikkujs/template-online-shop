import { useState, type FC } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Check, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { RestockAlerts } from '@/components/RestockAlerts'
import { QueryErrorCard } from '@/components/QueryErrorCard'
import { usePikkuQuery, usePikkuMutation } from '@sdk/api/pikku-react-query.gen'
import { m, asI18n } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'

const money = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'GBP' }).format(
    cents / 100
  )

/**
 * Stock is shown as a state rather than a number until it is nearly gone.
 *
 * "12 left" on a shelf of 200 is noise; "2 left" is the only stock figure a
 * shopper acts on. Showing the count only when it is low means the number
 * carries information every time it appears.
 *
 * `shrink-0` is load-bearing: the badge sits beside the item name, and without
 * it the badge lost the fight and rendered as "IN ST…", "SOLD…". The name can
 * wrap onto a second line; a clipped stock label just stops meaning anything.
 */
// @snippet start tr-param
const stockBadge = (stock: number) => {
  if (stock === 0) return <Badge tone="neutral">{m.catalogue__sold_out()}</Badge>
  if (stock <= 5)
    return <Badge tone="warning">{m.catalogue__low_stock({ count: stock })}</Badge>
  return <Badge tone="success">{m.catalogue__in_stock()}</Badge>
}
// @snippet end tr-param

export const CataloguePage: FC = () => {
  useLocale()
  const [search, setSearch] = useState('')

  const catalogue = usePikkuQuery('listItems', { search: search || undefined, limit: 24 })
  // The basket is fetched rather than assumed: it exists before sign-in, so the
  // id comes from the server rather than being derived from a session here.
  const basket = usePikkuQuery('getBasket', {})
  const addToBasket = usePikkuMutation('addToBasket')

  const [added, setAdded] = useState<string | null>(null)

  // A mutation rather than the RPC hook: `usePikkuRPC` is re-exported by
  // @pikku/react but not by the generated api.gen, so a one-off call still
  // goes through the generated surface.
  const checkAvailability = usePikkuMutation('checkItemAvailability')

  const add = useMutation({
    // Check stock at the moment of the click, not at the moment the page
    // rendered. A catalogue can be minutes old, and telling somebody "added"
    // for an item that has just gone is a lie they discover at checkout.
    mutationFn: async (itemId: string) => {
      const availability = await checkAvailability.mutateAsync({ itemId })
      if (!availability.available) {
        await catalogue.refetch()
        throw new Error('gone')
      }
      return addToBasket.mutateAsync({
        basketId: basket.data!.basketId,
        itemId,
        quantity: 1,
      })
    },
    onSuccess: (_result, itemId) => {
      setAdded(itemId)
      // Confirm in place rather than with a toast: the shopper's eyes are on
      // the card they just clicked, not the corner of the screen.
      setTimeout(() => setAdded((current) => (current === itemId ? null : current)), 1600)
    },
  })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={m.catalogue__title()}
        description={m.catalogue__subtitle()}
        actions={
          <div className="relative w-full sm:w-72">
            <Search
              aria-hidden
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              placeholder={m.catalogue__search_placeholder()}
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              aria-label={m.catalogue__search_label()}
              className="ps-9"
            />
          </div>
        }
      />

      {catalogue.isError ? (
        <QueryErrorCard error={catalogue.error} onRetry={() => void catalogue.refetch()} />
      ) : catalogue.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-lg" />
          ))}
        </div>
      ) : catalogue.data?.items.length === 0 ? (
        // Two different nothings. "Nothing matches that search" in front of an
        // empty search box blames the reader for a catalogue that is simply
        // empty, and hides the one fact they need — there is nothing to find yet.
        <Card className="flex flex-col items-center gap-1 px-6 py-12 text-center">
          <p className="font-semibold">
            {search ? m.catalogue__empty_title() : m.catalogue__empty_all_title()}
          </p>
          <p className="text-sm text-muted-foreground">
            {search ? m.catalogue__empty_hint() : m.catalogue__empty_all_hint()}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {catalogue.data?.items.map((item) => (
            // @snippet start tr-card
            <Card key={item.itemId} asChild className="flex flex-col justify-between gap-5 p-5">
              <article>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="leading-snug font-semibold">{asI18n(item.name)}</h2>
                    {stockBadge(item.stock)}
                  </div>
                  <p className="text-xs font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                    {asI18n(item.category.name)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <p className="text-lg font-[650] tabular-nums">{asI18n(money(item.priceCents))}</p>
                  <Button
                    size="sm"
                    variant={added === item.itemId ? 'secondary' : 'default'}
                    disabled={item.stock === 0 || !basket.data}
                    loading={add.isPending && add.variables === item.itemId}
                    onClick={() => add.mutate(item.itemId)}
                  >
                    {added === item.itemId ? <Check aria-hidden /> : null}
                    {added === item.itemId ? m.catalogue__added() : m.catalogue__add()}
                  </Button>
                </div>
              </article>
            </Card>
            // @snippet end tr-card
          ))}
        </div>
      )}
      <RestockAlerts items={catalogue.data?.items.filter((item) => item.stock === 0) ?? []} />
    </div>
  )
}
