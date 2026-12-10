/**
 * Examples for the safety net, versioning, tree-shaking and email pages of the website.
 * Files named *.example.ts are type-checked but ignored by `pikku all`.
 */
import { defineTables } from '@pikku/core/db'
import type {
  EmailService,
  SendEmailInput,
  SendEmailResult,
} from '@pikku/core/services'
import { pikkuFunc, pikkuSessionlessFunc } from '#pikku/function'
import { wireHTTP } from '#pikku/http'
import { wireQueueWorker } from '#pikku/queue'
import { pikkuServices } from '#pikku/setup'
import { pikkuPlatformServices } from '@pikku/core/lifecycle'
import { pikkuWorkflowGraph } from '#pikku/workflow'
import { PikkuRPC } from '../../../../../.pikku/sdk/api/exposed/pikku-rpc.gen.js'
import { z } from 'zod'
import * as emails from '@project/emails'
import type { EmailLocale } from '@project/emails'
import { TemplateEmailService } from '@pikku/core/services'

// ── safety net ──────────────────────────────────────────────

// @snippet start sn-route-params
export const getOrderStatus = pikkuFunc<
  { orderId: string },
  { status: string }
>({
  func: async ({ kysely }, { orderId }) =>
    kysely
      .selectFrom('order')
      .select('status')
      .where('orderId', '=', orderId)
      .executeTakeFirstOrThrow(),
})

export const wireOrderStatus = () =>
  wireHTTP({
    method: 'get',
    route: '/orders/:orderId/status',
    func: getOrderStatus,
  })
// @snippet end sn-route-params

// @snippet start sn-permissions-in-body
export const readOwnOrder = pikkuFunc<{ orderId: string }, { status: string }>({
  expose: true,
  permissionsInBody: true,
  func: async ({ kysely }, { orderId }, { session }) =>
    kysely
      .selectFrom('order')
      .select('status')
      .where('orderId', '=', orderId)
      .where('userId', '=', session.userId)
      .executeTakeFirstOrThrow(),
})
// @snippet end sn-permissions-in-body

// @snippet start sn-disabled
export const exportAllOrders = pikkuFunc({
  disabled: 'replaced by the export queue',
  func: async ({ kysely }) => kysely.selectFrom('order').selectAll().execute(),
})
// @snippet end sn-disabled

// @snippet start sn-tables
// db/tables.ts
export const tables = defineTables({
  wishlist: {
    columns: {
      wishlistId: { type: 'id', primaryKey: true },
      userId: { type: 'text', required: true },
      note: { type: 'text', renamedFrom: 'memo' },
    },
  },
})
// @snippet end sn-tables

// ── versioning ──────────────────────────────────────────────

const ItemRef = z.object({ itemId: z.string() })
const ItemName = z.object({ name: z.string() })

// @snippet start vs-override
export const legacyGetItemName = pikkuSessionlessFunc({
  override: 'getItemName',
  version: 1,
  input: ItemRef,
  output: ItemName,
  func: async ({ kysely }, { itemId }) =>
    kysely
      .selectFrom('item')
      .select('name')
      .where('itemId', '=', itemId)
      .executeTakeFirstOrThrow(),
})
// @snippet end vs-override

// @snippet start vs-client
// a client built before getItem grew its new fields
export const readOldItem = async () => {
  const client = new PikkuRPC()
  client.setServerUrl('http://localhost:4000')
  return client.invoke('getItem@v1', { itemId: 'mug' })
}
// @snippet end vs-client

// @snippet start vs-graph
export const restockCheckGraph = pikkuWorkflowGraph({
  description: 'Look an item up, then list what else is for sale',
  nodes: {
    look: 'getItem',
    others: 'listItems',
  },
  config: {
    look: {
      next: 'others',
      input: (ref) => ({ itemId: ref('trigger', 'itemId') }),
    },
    others: {
      input: () => ({ limit: 5 }),
    },
  },
})
// @snippet end vs-graph

// @snippet start vs-mock
export const getItemReviews = pikkuSessionlessFunc({
  mock: true,
  input: ItemRef,
  output: z.object({ stars: z.number() }),
})
// @snippet end vs-mock

// ── tree-shaking ────────────────────────────────────────────

// @snippet start ts-deploy-server
export const rebuildSearchIndex = pikkuSessionlessFunc({
  deploy: 'server',
  func: async ({ kysely }) => {
    await kysely.selectFrom('item').select('itemId').execute()
  },
})
// @snippet end ts-deploy-server

// @snippet start ts-lazy-services
// The runner is one of Pikku's services, so it comes from the host's platform
// services module; the build only constructs it when a function uses it.
export const createLeanPlatformServices = pikkuPlatformServices(
  async (_env, _services, { requiredServices }) => {
    // true only in a build whose functions use it
    if (!requiredServices.includes('agentRunner')) return {}
    const { VercelAgentRunner } = await import('@pikku/ai-vercel')
    return { agentRunner: new VercelAgentRunner({}) }
  }
)
// @snippet end ts-lazy-services

// ── email ───────────────────────────────────────────────────

// @snippet start em-send-template
export const sendPasswordReset = pikkuSessionlessFunc<
  { email: string; resetUrl: string; locale: EmailLocale },
  void
>({
  func: async ({ emailService }, { email, resetUrl, locale }) => {
    await emailService.send({
      to: email,
      template: {
        name: 'reset-password',
        locale,
        data: { email, resetUrl },
      },
    })
  },
})
// @snippet end em-send-template

// @snippet start em-envelope
export const sendStockReport = pikkuSessionlessFunc({
  func: async ({ emailService }) => {
    await emailService.send({
      to: ['buyer@example.com', 'stock@example.com'],
      cc: 'manager@example.com',
      bcc: 'archive@example.com',
      replyTo: 'stock@example.com',
      subject: 'Stock report',
      text: 'Three items are running low.',
    })
  },
})
// @snippet end em-envelope

// @snippet start em-labels
export const sendReceipt = pikkuSessionlessFunc<{ email: string }, void>({
  func: async ({ emailService }, { email }) => {
    await emailService.send({
      to: email,
      from: 'shop@example.com',
      subject: 'Your receipt',
      headers: { 'x-order-source': 'web' },
      html: '<p>Thank you for your order.</p>',
      text: 'Thank you for your order.',
    })
  },
})
// @snippet end em-labels

// @snippet start em-attachment
export const sendInvoice = pikkuSessionlessFunc<
  { email: string; csv: string },
  void
>({
  func: async ({ emailService }, { email, csv }) => {
    await emailService.send({
      to: email,
      subject: 'Your invoice',
      text: 'The invoice is attached.',
      attachments: [
        {
          filename: 'invoice.csv',
          // a string is read as base64
          content: Buffer.from(csv).toString('base64'),
          contentType: 'text/csv',
          disposition: 'attachment',
        },
      ],
    })
  },
})
// @snippet end em-attachment

// @snippet start em-provider
export class ProviderEmailService implements EmailService {
  constructor(
    private readonly endpoint: string,
    private readonly apiKey: string
  ) {}

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(input),
    })
    if (!response.ok) {
      throw new Error(`Email provider answered ${response.status}`)
    }
    return {}
  }
}
// @snippet end em-provider

// @snippet start em-provider-swap
export const createProductionServices = pikkuServices(
  async (config, existingServices) => {
    // your provider renders nothing: the template service does that first
    const emailService = new TemplateEmailService({
      emails,
      delegate: new ProviderEmailService(
        'https://api.your-provider.example/send',
        process.env.EMAIL_API_KEY!
      ),
    })
    return { ...existingServices, config, emailService }
  }
)
// @snippet end em-provider-swap

// @snippet start em-queue
export const sendReceiptLater = pikkuSessionlessFunc<{ email: string }, void>({
  func: async ({ queueService }, { email }) => {
    await queueService?.add('receipt-email', { email })
  },
})

export const deliverReceipt = pikkuSessionlessFunc<{ email: string }, void>({
  func: async ({ emailService }, { email }) => {
    await emailService.send({
      to: email,
      subject: 'Your receipt',
      text: 'Thank you for your order.',
    })
  },
})

export const wireReceiptQueue = () =>
  wireQueueWorker({ name: 'receipt-email', func: deliverReceipt })
// @snippet end em-queue
