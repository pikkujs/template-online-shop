import { pikkuFunc } from '#pikku/function'

// @snippet start listDueRestockAlerts
export const listDueRestockAlerts = pikkuFunc({
  expose: true,
  scopes: ['catalogue:write'],
  description: 'Restock alerts that can be sent. Admin only.',
  func: async ({ kysely, logger }) => {
    const due = await kysely
      .selectFrom('restockAlert')
      .innerJoin('item', 'item.itemId', 'restockAlert.itemId')
      .select(['restockAlert.restockAlertId', 'item.name'])
      .where('restockAlert.status', '=', 'waiting')
      .where('item.stock', '>', 0)
      .execute()

    // ids are safe to log; the shopper's email never leaves the database
    logger.info({ due: due.map((alert) => alert.restockAlertId) })
    return due
  },
})
// @snippet end listDueRestockAlerts
