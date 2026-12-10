/**
 * Short, real examples for the queue, cron, trigger and gateway feature pages on pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { z } from 'zod'
import { SignedQueueService } from '@pikku/core/queue'
import { InMemoryQueueService } from '@pikku/core/services/in-memory-queue'
import { SlackGatewayAdapter } from '@pikku/gateway-slack'
import { pikkuSessionlessFunc } from '#pikku/function'
import { pikkuMiddleware } from '#pikku/middleware'
import { wireQueueWorker } from '#pikku/queue/pikku-queue-types.gen.js'
import {
  pikkuTriggerFunc,
  pikkuWebhookReceive,
  wireTrigger,
  wireTriggerSource,
  wireTriggerWebhookSource,
} from '#pikku/trigger/pikku-trigger-types.gen.js'
import { wireGateway } from '#pikku/gateway'
import type { GatewayAdapter } from '#pikku/gateway'
import { pikkuPlatformServices } from '@pikku/core/lifecycle'
import { sendOrderConfirmation } from '../../functions/notifications/send-order-confirmation.function.js'
import { onLowStock } from '../../functions/on-low-stock.function.js'
import { handleChatMessage } from '../../functions/gateway/handle-chat-message.function.js'

// ---------------------------------------------------------------- Queue

// The queue is one of Pikku's services, so the host's platform services module supplies it.
export const queueIdentity = pikkuPlatformServices(async (_env, existing) => {
  const { secrets, logger } = existing
  // @snippet start ft-queue-signed
  // signs the user id with the PIKKU_QUEUE_IDENTITY_SECRET secret
  const queueService = new SignedQueueService(
    new InMemoryQueueService(),
    secrets!,
    logger!
  )
  // @snippet end ft-queue-signed
  return { queueService }
})

export const confirmAsUser = pikkuSessionlessFunc({
  input: z.object({ orderId: z.string(), userId: z.string() }),
  func: async ({ queueService }, { orderId, userId }) => {
    // @snippet start ft-queue-job-options
    await queueService?.add(
      'send-order-confirmation',
      { orderId, userId },
      {
        attempts: 5,
        backoff: { type: 'exponential', delay: 1000 },
        // the user the job runs for; needs SignedQueueService
        pikkuUserId: userId,
        // counted against the worker's groupConcurrency
        group: { id: userId, tier: 'pro' },
      }
    )
    // @snippet end ft-queue-job-options
  },
})

export const traceElsewhere = pikkuSessionlessFunc({
  input: z.object({ orderId: z.string(), userId: z.string() }),
  func: async ({ queueService }, data) => {
    // @snippet start ft-queue-traceparent
    await queueService?.add('send-order-confirmation', data, {
      // left out, the calling function's trace is used
      traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
    })
    // @snippet end ft-queue-traceparent
  },
})

export const timeJob = pikkuMiddleware(async ({ logger }, _wire, next) => {
  const start = Date.now()
  await next()
  logger.info({ event: 'job_timing', ms: Date.now() - start })
})

export const wireTunedWorker = () => {
  // @snippet start ft-queue-worker
  wireQueueWorker({
    name: 'send-order-confirmation',
    func: sendOrderConfirmation,
    middleware: [timeJob],
    tags: ['emails'],
    config: {
      batchSize: 5,
      groupConcurrency: { default: 1, tiers: { pro: 3 } },
      lockDuration: 30_000,
      pollInterval: 2_000,
      removeOnComplete: 100,
      removeOnFail: 500,
      maxStalledCount: 2,
      drainDelay: 5,
      autorun: true,
    },
  })
  // @snippet end ft-queue-worker
}

// ---------------------------------------------------------------- Cron

// @snippet start ft-cron-history
export const reportRuns = pikkuSessionlessFunc({
  func: async ({ schedulerService }) => {
    const runs = await schedulerService!.getTaskRuns()
    const { nextRun, lastRun, history } = runs['dailySalesReport']!
    return { nextRun, lastRun, history }
  },
})
// @snippet end ft-cron-history

// @snippet start ft-cron-unschedule
export const reportLater = pikkuSessionlessFunc({
  func: async ({ schedulerService }) => {
    const taskId = await schedulerService!.scheduleRPC('30m', 'dailySalesReport')
    await schedulerService!.unschedule(taskId)
  },
})
// @snippet end ft-cron-unschedule

// @snippet start ft-cron-wire
export const describeRun = pikkuSessionlessFunc<void, void>({
  func: async ({ logger }, _data, { scheduledTask }) => {
    const { name, schedule, executionTime } = scheduledTask!
    logger.info({ name, schedule, executionTime })
  },
})
// @snippet end ft-cron-wire

// ---------------------------------------------------------------- Trigger

declare const warehouse: {
  onStock: (
    below: number,
    listener: (level: { itemId: string; name: string; stock: number }) => void
  ) => () => void
}

// @snippet start ft-trigger-source
export const warehouseStockFeed = pikkuTriggerFunc<
  { threshold: number },
  { itemId: string; name: string; stock: number }
>({
  // runs once, with singleton services: no session, no request
  func: async ({ logger }, { threshold }, { trigger }) => {
    const unsubscribe = warehouse.onStock(threshold, (level) => {
      trigger.invoke(level)
    })
    logger.info('listening to the warehouse')
    // the teardown
    return () => unsubscribe()
  },
})

export const wireWarehouseFeed = () =>
  wireTriggerSource({
    name: 'low-stock',
    func: warehouseStockFeed,
    input: { threshold: 5 },
  })
// @snippet end ft-trigger-source

declare const vendorFeed: {
  onChange: (listener: (change: { ownerId: string }) => void) => () => void
}

// @snippet start ft-trigger-user
export const vendorFeedSource = pikkuTriggerFunc<void, { ownerId: string }>(
  async (_services, _input, { trigger }) =>
    vendorFeed.onChange((change) => {
      // the target runs as this user, with their stored session
      trigger.invoke(change, { pikkuUserId: change.ownerId })
    })
)
// @snippet end ft-trigger-user

export const wireDescribedTrigger = () => {
  // @snippet start ft-trigger-described
  wireTrigger({
    name: 'warehouse:stock.low',
    func: onLowStock,
    description: 'The warehouse reports an item running out',
    tags: ['stock'],
  })
  // @snippet end ft-trigger-described
}

export const readStockWebhook = pikkuWebhookReceive({
  func: async (_services, request) => {
    const body = JSON.parse(new TextDecoder().decode(request.body))
    return { events: [{ name: 'stock.low', id: body.id, data: body.item }] }
  },
})

export const wireWarehouseWebhook = () => {
  // @snippet start ft-trigger-webhook
  wireTriggerWebhookSource({
    name: 'warehouse',
    route: '/webhooks/warehouse',
    method: ['head', 'post'],
    verify: {
      hmac: {
        header: 'x-signature',
        algorithm: 'sha256',
        encoding: 'hex',
      },
    },
    events: {
      'stock.low': z.object({
        itemId: z.string(),
        name: z.string(),
        stock: z.number(),
      }),
    },
    receive: readStockWebhook,
  })
  // @snippet end ft-trigger-webhook
}

// ---------------------------------------------------------------- Gateway

declare const chatAdapter: GatewayAdapter

// @snippet start ft-gateway-slack
export const wireSlack = () =>
  wireGateway({
    name: 'slack',
    type: 'webhook',
    route: '/webhooks/slack',
    adapter: new SlackGatewayAdapter({
      signingSecret: process.env.SLACK_SIGNING_SECRET!,
      tokenResolver: async () => process.env.SLACK_BOT_TOKEN ?? null,
    }),
    func: handleChatMessage,
  })
// @snippet end ft-gateway-slack

// @snippet start ft-gateway-verify
export const verifiedAdapter: GatewayAdapter = {
  ...chatAdapter,
  async verifyWebhook(data, request) {
    const { challenge } = data as { challenge?: string }
    if (request?.header('x-chat-token') !== process.env.CHAT_TOKEN) {
      return { verified: false }
    }
    return { verified: true, response: { challenge } }
  },
}
// @snippet end ft-gateway-verify

// @snippet start ft-gateway-wire
export const greetOnce = pikkuSessionlessFunc({
  func: async (_services, _message, { gateway }) => {
    const { gatewayName, platform, senderId, send } = gateway!
    // answer more than once, or from anywhere in the call
    await send({ text: `Looking that up on ${platform}…` })
    return { text: `${gatewayName}: done, ${senderId}` }
  },
})
// @snippet end ft-gateway-wire

// @snippet start ft-gateway-reply
export const replyWithCard = pikkuSessionlessFunc({
  input: z.object({ senderId: z.string(), text: z.string() }),
  func: async () => ({
    text: 'Your order has shipped',
    // the platform's own rich content, such as Slack blocks
    richContent: { blocks: [] },
    attachments: [{ type: 'image', url: 'https://shop.example.com/mug.png' }],
  }),
})
// @snippet end ft-gateway-reply

export const knownSender = pikkuMiddleware(async (_services, _wire, next) => {
  await next()
})

export const wireSupportChat = () => {
  // @snippet start ft-gateway-wiring
  wireGateway({
    name: 'support-chat',
    type: 'webhook',
    route: '/webhooks/support',
    // kept in the generated metadata
    platform: 'acme-chat',
    adapter: verifiedAdapter,
    func: handleChatMessage,
    // runs before the handler's checks
    middleware: [knownSender],
    auth: false,
    tags: ['support'],
  })
  // @snippet end ft-gateway-wiring
}
