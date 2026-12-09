import { useState, type FC } from 'react'
import type { I18nString } from '@pikku/react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { TextField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { SelectField } from '@/components/ui/select'
import { usePikkuQuery, usePikkuMutation } from '@sdk/api/pikku-react-query.gen'
import { LiveFeed } from '@/components/LiveFeed'
import { AgentChat } from '@/components/AgentChat'
import { m, asI18n } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'

const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')

/**
 * Running the shop, as opposed to shopping in it.
 *
 * `createCategory`, `createItem`, `updateItem`, `dailySalesReport` and
 * `cleanupAbandonedBaskets` were all wired, scoped and unreachable: the app
 * could sell things and could not stock them, and the two scheduled jobs could
 * only be waited for. An admin with no screen is a database with extra steps.
 */
export const AdminPage: FC = () => {
  useLocale()
  const categories = usePikkuQuery('listCategories', null)
  const items = usePikkuQuery('listItems', { limit: 50 })
  const createCategory = usePikkuMutation('createCategory')
  const createItem = usePikkuMutation('createItem')
  const updateItem = usePikkuMutation('updateItem')
  const salesReport = usePikkuMutation('dailySalesReport')
  const sweepBaskets = usePikkuMutation('cleanupAbandonedBaskets')
  // The low-stock pass. It used to be a `setInterval` inside a trigger source,
  // which meant nobody could force it: an item that ran down between ticks was
  // invisible until the next one, and there was no way to check the alert path
  // worked at all. As a scheduled task it can also be run on demand, which is
  // what this button is.
  const sweepStock = usePikkuMutation('sweepLowStock')
  const startExport = usePikkuMutation('startExport')
  const conditionalReport = usePikkuMutation('conditionalReport')

  const [categoryName, setCategoryName] = useState('')
  const [itemName, setItemName] = useState('')
  const [price, setPrice] = useState('1200')
  const [stock, setStock] = useState('10')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [restockId, setRestockId] = useState<string | null>(null)
  const [restockTo, setRestockTo] = useState('10')
  const [note, setNote] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  const categoryOptions = (categories.data ?? []).map((c) => ({ value: c.categoryId, label: asI18n(c.name) }))
  const itemOptions = (items.data?.items ?? []).map((i) => ({ value: i.itemId, label: asI18n(i.name) }))
  const chosenCategory = categoryId ?? categoryOptions[0]?.value ?? null
  const chosenItem = restockId ?? itemOptions[0]?.value ?? null

  const run = async (what: () => Promise<unknown>) => {
    setFailed(false)
    setNote(null)
    try {
      await what()
      setNote(m.admin__done())
      await Promise.all([categories.refetch(), items.refetch()])
    } catch {
      setFailed(true)
    }
  }

  const job = (label: I18nString, mutation: { isPending: boolean; mutateAsync: (input: null) => Promise<unknown> }) => (
    <Button
      variant="outline"
      loading={mutation.isPending}
      onClick={() => void run(() => mutation.mutateAsync(null))}
    >
      {label}
    </Button>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={m.admin__title()} description={m.admin__subtitle()} />

      {note ? <Alert tone="success">{asI18n(note)}</Alert> : null}
      {failed && <Alert tone="danger">{m.admin__failed()}</Alert>}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <Card asChild className="flex flex-col gap-4 p-5">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!categoryName.trim()) return
              void run(async () => {
                await createCategory.mutateAsync({
                  name: categoryName.trim(),
                  slug: slugify(categoryName),
                })
                setCategoryName('')
              })
            }}
          >
            <CardTitle>{m.admin__category_title()}</CardTitle>
            <div className="flex flex-wrap items-end gap-3">
              <TextField
                label={m.admin__category_name()}
                value={categoryName}
                onChange={(e) => setCategoryName(e.currentTarget.value)}
                className="w-full sm:w-72"
              />
              <Button type="submit" loading={createCategory.isPending} disabled={!categoryName.trim()}>
                {m.admin__category_add()}
              </Button>
            </div>
          </form>
        </Card>

        <Card asChild className="flex flex-col gap-4 p-5">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!chosenItem) return
              void run(() => updateItem.mutateAsync({ itemId: chosenItem, stock: Number(restockTo) }))
            }}
          >
            <CardTitle>{m.admin__restock_title()}</CardTitle>
            <div className="flex flex-wrap items-end gap-3">
              <SelectField
                label={m.admin__restock_item()}
                options={itemOptions}
                value={chosenItem}
                onChange={setRestockId}
                className="w-full sm:w-64"
              />
              <TextField
                label={m.admin__restock_to()}
                type="number"
                inputMode="numeric"
                min={0}
                value={restockTo}
                onChange={(e) => setRestockTo(e.currentTarget.value)}
                className="w-32"
              />
              <Button type="submit" variant="outline" loading={updateItem.isPending} disabled={!chosenItem}>
                {m.admin__restock_action()}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <Card asChild className="flex flex-col gap-4 p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!itemName.trim() || !chosenCategory) return
            void run(async () => {
              await createItem.mutateAsync({
                categoryId: chosenCategory,
                name: itemName.trim(),
                slug: slugify(itemName),
                priceCents: Number(price),
                stock: Number(stock),
              })
              setItemName('')
            })
          }}
        >
          <CardTitle>{m.admin__item_title()}</CardTitle>
          <div className="flex flex-wrap items-end gap-3">
            <TextField
              label={m.admin__item_name()}
              value={itemName}
              onChange={(e) => setItemName(e.currentTarget.value)}
              className="w-full sm:w-60"
            />
            <SelectField
              label={m.admin__item_category()}
              options={categoryOptions}
              value={chosenCategory}
              onChange={setCategoryId}
              className="w-full sm:w-52"
            />
            <TextField
              label={m.admin__item_price()}
              type="number"
              inputMode="numeric"
              min={1}
              value={price}
              onChange={(e) => setPrice(e.currentTarget.value)}
              className="w-[calc(50%-0.375rem)] sm:w-36"
            />
            <TextField
              label={m.admin__item_stock()}
              type="number"
              inputMode="numeric"
              min={0}
              value={stock}
              onChange={(e) => setStock(e.currentTarget.value)}
              className="w-[calc(50%-0.375rem)] sm:w-28"
            />
            <Button
              type="submit"
              loading={createItem.isPending}
              disabled={!itemName.trim() || !chosenCategory}
            >
              {m.admin__item_add()}
            </Button>
          </div>
        </form>
      </Card>

      {/* The ops agent holds listOrders/getOrder/cancelOrder — the same three
          things this page is for, which is why it belongs here rather than on a
          separate screen. It was declared, wired to nothing and had no UI. */}
      <Card className="flex flex-col gap-3 p-5">
        <CardTitle>{m.assistant__ops_title()}</CardTitle>
        <AgentChat agent="ops" />
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <CardTitle>{m.admin__jobs_title()}</CardTitle>
          <CardDescription>{m.admin__jobs_body()}</CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {job(m.admin__report(), salesReport)}
          {job(m.admin__sweep(), sweepBaskets)}
          {job(m.admin__sweep_stock(), sweepStock)}
          {job(m.admin__export(), startExport)}
          {job(m.admin__conditional(), conditionalReport)}
        </div>
      </Card>

      <LiveFeed />
    </div>
  )
}
