import { useState, type FC } from 'react'
import { Bell, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { usePikkuQuery, usePikkuMutation } from '@sdk/api/pikku-react-query.gen'
import { m, asI18n } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'

type Props = { items: { itemId: string; name: string }[] }

/**
 * Sold-out items can ask for an email when they are back. The address is the
 * signed-in shopper's own, so there is nothing to type.
 */
export const RestockAlerts: FC<Props> = ({ items }) => {
  useLocale()
  const session = usePikkuQuery('getSession', {})
  const requestRestockAlert = usePikkuMutation('requestRestockAlert')
  const [asked, setAsked] = useState<Set<string>>(new Set())

  if (items.length === 0) return null

  return (
    <Card className="flex flex-col gap-3 p-5">
      <CardTitle>{m.catalogue__notify_title()}</CardTitle>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.itemId} className="flex items-center justify-between gap-4 text-sm">
            <span className="min-w-0">{asI18n(item.name)}</span>
            <Button
              size="sm"
              variant="secondary"
              disabled={!session.data || asked.has(item.itemId)}
              loading={
                requestRestockAlert.isPending &&
                requestRestockAlert.variables?.itemId === item.itemId
              }
              onClick={() =>
                requestRestockAlert
                  .mutateAsync({ itemId: item.itemId, email: session.data!.email })
                  .then(() => setAsked((prev) => new Set(prev).add(item.itemId)))
                  .catch(() => {})
              }
            >
              {asked.has(item.itemId) ? <Check aria-hidden /> : <Bell aria-hidden />}
              {asked.has(item.itemId) ? m.catalogue__notify_set() : m.catalogue__notify()}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
