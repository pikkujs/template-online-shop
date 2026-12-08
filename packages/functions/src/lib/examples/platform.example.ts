import { z } from 'zod'
import { pikkuFunc, pikkuSessionlessFunc } from '#pikku/function'
import { pikkuConfig } from '#pikku/setup'
import {
  type TypedWebhookService,
  typedWebhookService,
} from '#pikku/webhooks/pikku-outgoing-webhooks.gen.js'

// Examples for the website's webhooks and audit pages. `*.example.ts` is ignored by `pikku all`, so this file is
// type-checked but never inspected or run. The order.paid event itself is declared in wirings/shop.webhooks.ts,
// where `pikku all` collects it.

// ---------------------------------------------------------------- Webhooks: sending

// @snippet start wh-send
export const tellWarehouse = pikkuSessionlessFunc({
  input: z.object({ orderId: z.string() }),
  func: async ({ webhookService }, { orderId }) => {
    const webhooks = typedWebhookService(webhookService!)
    const { jobId } = await webhooks.send({
      url: 'https://warehouse.example.com/hooks/shop',
      event: 'order.paid',
      data: { orderId, paidAt: new Date().toISOString() },
    })
    return { jobId }
  },
})
// @snippet end wh-send

export const tellWarehouseAgain = (webhooks: TypedWebhookService, orderId: string) =>
  // @snippet start wh-send-options
  webhooks.send({
    url: 'https://warehouse.example.com/hooks/shop',
    event: 'order.paid',
    data: { orderId, paidAt: new Date().toISOString() },
    headers: { 'X-Shop': 'main' },
    // this delivery only: more tries, a fixed minute apart
    retries: 8,
    retryDelay: '1m',
  })
// @snippet end wh-send-options

export const wrongPayload = (webhooks: TypedWebhookService) =>
  webhooks.send({
    url: 'https://warehouse.example.com/hooks/shop',
    event: 'order.paid',
    // @ts-expect-error paidAt is missing, so the order.paid schema refuses the data
    data: { orderId: 'o_1' },
  })

// @snippet start wh-config
export const createWebhookConfig = pikkuConfig(async () => ({
  port: 4003,
  hostname: '0.0.0.0',
  webhook: {
    // the name of a secret, read through the secret service
    secret: 'WAREHOUSE_WEBHOOK_SECRET',
    signatureHeader: 'X-Pikku-Signature',
    retries: 5,
    retryDelay: '30s',
    allowedHosts: ['warehouse.example.com'],
    privateHosts: ['packing.internal:8080'],
  },
}))
// @snippet end wh-config

// @snippet start wh-history
export const warehouseDeliveries = pikkuFunc({
  scopes: ['orders'],
  func: async ({ webhookService }) => {
    const deliveries = await webhookService!.listDeliveries({ limit: 20 })
    // the queue-only service keeps no history, so this list is empty there
    return deliveries.map(({ deliveryId, event, status, attempts }) => ({
      deliveryId,
      event,
      status,
      attempts,
    }))
  },
})
// @snippet end wh-history

// ---------------------------------------------------------------- Audit

// @snippet start au-cancel
export const cancelOrderOnRecord = pikkuFunc({
  audit: true,
  scopes: ['orders:cancel'],
  input: z.object({ orderId: z.string(), reason: z.string() }),
  func: async ({ kysely, auditLog }, { orderId, reason }) => {
    await kysely
      .updateTable('order')
      .set({ status: 'cancelled', updatedAt: new Date().toISOString() })
      .where('orderId', '=', orderId)
      .execute()

    await auditLog.write({
      type: 'order.cancelled',
      source: 'explicit',
      metadata: { orderId, reason },
    })
  },
})
// @snippet end au-cancel

// @snippet start au-transactional
export const refundOnRecord = pikkuFunc({
  // each write waits for the audit service; if it fails, so does the refund
  audit: { durability: 'transactional' },
  scopes: ['orders:refund'],
  input: z.object({ orderId: z.string(), amount: z.number() }),
  func: async ({ auditLog }, { orderId, amount }) => {
    await auditLog.write({
      type: 'order.refunded',
      source: 'explicit',
      outcome: 'success',
      metadata: { orderId, amount },
    })
  },
})
// @snippet end au-transactional

// @snippet start au-read
export const cancellationsThisWeek = pikkuFunc({
  scopes: ['orders'],
  func: async ({ audit }) => {
    if (!audit?.query) {
      throw new Error('This audit service cannot be read back')
    }
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const { events } = await audit.query({
      types: ['order.cancelled'],
      from: weekAgo.toISOString(),
      limit: 50,
    })
    return events.map((event) => ({
      orderId: event.metadata?.orderId,
      by: event.userIdentity?.userId,
      at: event.occurredAt,
    }))
  },
})
// @snippet end au-read
