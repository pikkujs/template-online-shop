import { z } from 'zod'
import { defineOutgoingWebhook } from '@pikku/core/webhook'

/**
 * The webhooks this shop sends. Declaring one sends nothing and registers no
 * URL: `pikku all` collects it, so `webhookService.send({ event: 'order.paid' })`
 * checks its data against this schema.
 */
// @snippet start wh-define
export const orderPaid = defineOutgoingWebhook({
  event: 'order.paid',
  title: 'Order paid',
  description: 'Sent to the warehouse once Stripe confirms the payment, so it can pack the order.',
  payload: z.object({
    orderId: z.string(),
    paidAt: z.string(),
  }),
})
// @snippet end wh-define
