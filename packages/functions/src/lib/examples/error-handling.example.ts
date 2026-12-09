/**
 * Throwing errors and what each caller gets back, for the Errors page on pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  addError,
  BadGatewayError,
  ConflictError,
  isExpectedError,
  NotFoundError,
  PikkuError,
} from '@pikku/core/errors'
import type { Logger } from '@pikku/core/services'
import { pikkuSessionlessFunc } from '#pikku/function'

// @snippet start er-builtin
export const getShopItem = pikkuSessionlessFunc({
  input: z.object({ itemId: z.string() }),
  func: async ({ kysely }, { itemId }) => {
    const item = await kysely
      .selectFrom('item')
      .select(['itemId', 'name', 'stock'])
      .where('itemId', '=', itemId)
      .executeTakeFirst()
    // a 404, with this message
    if (!item) throw new NotFoundError(`No item ${itemId}`)
    return item
  },
})
// @snippet end er-builtin

// @snippet start er-define
export class NotEnoughStockError extends PikkuError {
  // sent to the caller beside the message, for a 4xx only
  payload: { itemId: string; inStock: number }

  constructor(itemId: string, inStock: number) {
    super(`Only ${inStock} left`)
    this.payload = { itemId, inStock }
  }
}

addError(NotEnoughStockError, {
  status: 409,
  message: 'There is not enough of this item in stock.',
})
// @snippet end er-define

// @snippet start er-throw
export const addCupsToBasket = pikkuSessionlessFunc({
  input: z.object({
    basketId: z.string(),
    itemId: z.string(),
    quantity: z.number().int().min(1),
  }),
  func: async ({ kysely }, { basketId, itemId, quantity }) => {
    const item = await kysely
      .selectFrom('item')
      .select('stock')
      .where('itemId', '=', itemId)
      .executeTakeFirst()
    if (!item) throw new NotFoundError(`No item ${itemId}`)

    if (quantity > item.stock) {
      // a 409, with the message and the payload
      throw new NotEnoughStockError(itemId, item.stock)
    }

    await kysely
      .insertInto('basketItem')
      .values({ basketItemId: randomUUID(), basketId, itemId, quantity })
      .execute()
  },
})
// @snippet end er-throw

// @snippet start er-subclass
// no addError: it answers 409, as ConflictError does
export class BasketLockedError extends ConflictError {}
// @snippet end er-subclass

// @snippet start er-upstream
export const quoteDelivery = pikkuSessionlessFunc({
  input: z.object({ postcode: z.string() }),
  func: async ({ logger }, { postcode }) => {
    const url = `https://carrier.example.com/quote?postcode=${encodeURIComponent(postcode)}`
    const response = await fetch(url)
    if (!response.ok) {
      logger.warn({ event: 'carrier_failed', status: response.status })
      // in production the caller gets 502 and BadGatewayError's own
      // message, never this one
      throw new BadGatewayError(`Carrier answered ${response.status}`)
    }
    return (await response.json()) as { pence: number }
  },
})
// @snippet end er-upstream

// @snippet start er-expected
export const logFailure = (logger: Logger, error: unknown) => {
  if (isExpectedError(error)) {
    // thrown on purpose: the message is enough
    logger.warn((error as Error).message)
  } else {
    // a bug: keep the stack
    logger.error(error as Error)
  }
}
// @snippet end er-expected

// @snippet start er-queue
export const sendRestockEmail = pikkuSessionlessFunc({
  input: z.object({ itemId: z.string() }),
  func: async ({ kysely, logger }, { itemId }, { queue }) => {
    const item = await kysely
      .selectFrom('item')
      .select(['name', 'stock'])
      .where('itemId', '=', itemId)
      .executeTakeFirst()

    // nothing to do: the job ends here and is not retried
    if (!item) return await queue!.discard(`No item ${itemId}`)

    // anything thrown fails this attempt, and the queue tries again
    if (item.stock === 0) throw new Error('Still out of stock')

    logger.info({ event: 'restock_email', itemId })
  },
})
// @snippet end er-queue
