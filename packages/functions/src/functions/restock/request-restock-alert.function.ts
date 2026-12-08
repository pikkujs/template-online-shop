import { randomUUID } from 'node:crypto'
import { pikkuSessionlessFunc } from '#pikku/function'
// @snippet start db-zod-import
import { RestockAlertInsertZ } from '#pikku/db/zod.gen.js'

export const RequestRestockAlertInput = RestockAlertInsertZ.pick({
  itemId: true,
  email: true,
})
// @snippet end db-zod-import

// @snippet start requestRestockAlert
export const requestRestockAlert = pikkuSessionlessFunc({
  expose: true,
  auth: false,
  audit: true,
  description: 'Ask for an email when a sold-out item is back.',
  input: RequestRestockAlertInput,
  func: async ({ kysely }, { itemId, email }) => {
    await kysely
      .insertInto('restockAlert')
      .values({ restockAlertId: randomUUID(), itemId, email })
      .onConflict((oc) => oc.columns(['itemId', 'email']).doNothing())
      .execute()
  },
})
// @snippet end requestRestockAlert
