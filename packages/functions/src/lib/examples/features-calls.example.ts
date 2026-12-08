/**
 * Short, real examples for the HTTP, realtime, RPC and CLI feature pages on pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { z } from 'zod'
import { PikkuError, addError } from '@pikku/core/errors'
import { fetch } from '@pikku/core/http'
import { PgEventHubRelay } from '@pikku/kysely-postgres'
import { PikkuFetchError } from '@pikku/fetch'
import {
  pikkuFunc,
  pikkuSessionlessFunc,
} from '#pikku/function'
import { wireHTTP } from '#pikku/http'
import { addHTTPMiddleware, authBearer, pikkuMiddleware } from '#pikku/middleware'
import {
  wireChannel,
  pikkuChannelFunc,
} from '#pikku/channel/pikku-channel-types.gen.js'
import {
  wireCLI,
  pikkuCLICommand,
  pikkuCLIRender,
} from '#pikku/cli/pikku-cli-types.gen.js'
import { pikkuServices } from '#pikku/setup'
import { PikkuRPC } from '#pikku/sdk/api/exposed/pikku-rpc.gen.js'
import { PikkuWebSocket } from '#pikku/sdk/api/exposed/pikku-websocket.gen.js'
import { getItem } from '../../functions/items/get-item.function.js'
import { listItems } from '../../functions/items/list-items.function.js'
import { cancelOrder } from '../../functions/orders/cancel-order.function.js'
import { isAuthenticated } from '../../wirings/shop.security.js'

// ---------------------------------------------------------------- HTTP

export const importItems = pikkuSessionlessFunc({
  input: z.object({ source: z.string(), dryRun: z.boolean().optional() }),
  func: async (_services, data) => data,
})

export const priceListCsv = pikkuSessionlessFunc({
  func: async ({ kysely }) => {
    const rows = await kysely
      .selectFrom('item')
      .select(['name', 'priceCents'])
      .execute()
    return rows.map((row) => `${row.name},${row.priceCents}`).join('\n')
  },
})

export const wireHttpExtras = () => {
  // @snippet start ft-http-query
  wireHTTP({
    method: 'post',
    route: '/items/import',
    func: importItems,
    auth: false,
    // `dryRun` arrives as ?dryRun=true, `source` in the body
    query: ['dryRun'],
  })
  // @snippet end ft-http-query

  // @snippet start ft-http-headers
  wireHTTP({
    method: 'post',
    route: '/items/import',
    func: importItems,
    auth: false,
    // a request without this header is a 422
    headers: z.object({ 'x-import-source': z.string() }),
  })
  // @snippet end ft-http-headers

  // @snippet start ft-http-route-rate-limit
  wireHTTP({
    method: 'post',
    route: '/orders/:orderId/cancel',
    func: cancelOrder,
    // replaces the function's limit and the global one, for this route
    rateLimit: { limit: 5, windowMs: 60_000, ipHeader: 'x-forwarded-for' },
  })
  // @snippet end ft-http-route-rate-limit

  // @snippet start ft-http-returns-json
  wireHTTP({
    method: 'get',
    route: '/items/prices.csv',
    func: priceListCsv,
    auth: false,
    returnsJSON: false,
  })
  // @snippet end ft-http-returns-json
}

// @snippet start ft-http-response
export const redirectToItem = pikkuSessionlessFunc({
  input: z.object({ itemId: z.string() }),
  func: async (_services, { itemId }) =>
    // a web Response keeps its status, headers and cookies
    new Response(null, {
      status: 302,
      headers: { location: `/items/${itemId}` },
    }),
})
// @snippet end ft-http-response

// @snippet start ft-http-host
// Bun, Cloudflare, Next.js and other fetch hosts hand over a web Request
export const handleRequest = (request: Request) =>
  fetch(request, {
    maxBodySize: 1024 * 1024,
    exposeErrors: true,
    respondWith404: false,
    coerceDataFromSchema: true,
    trustInboundTraceparent: true,
  })
// @snippet end ft-http-host

// ---------------------------------------------------------------- Realtime

export const wireSocketSignIn = () => {
  // @snippet start ft-ws-upgrade
  // runs against the upgrade request, before the socket is accepted
  addHTTPMiddleware('*', [authBearer({})])
  // @snippet end ft-ws-upgrade
}

export const stampMessage = pikkuChannelFunc<
  { text: string },
  { text: string; count: number }
>({
  // @snippet start ft-ws-state
  func: async (_services, { text }, { channel }) => {
    const seen = ((await channel.getState()) as number | undefined) ?? 0
    await channel.setState(seen + 1)
    return { text, count: seen + 1 }
  },
  // @snippet end ft-ws-state
})

export const connectionLogger = pikkuMiddleware(
  async ({ logger }, _wire, next) => {
    logger.info('socket opening')
    await next()
  }
)

export const wireUploadChannel = () => {
  // @snippet start ft-ws-channel
  wireChannel({
    name: 'item-photos',
    route: '/items/photos',
    auth: true,
    tags: ['admin'],
    middleware: [connectionLogger],
    // any message no action claimed
    onMessage: stampMessage,
    // raw bytes go to their own handler
    binary: true,
    onBinaryMessage: async ({ logger }, bytes) => {
      logger.info({ bytes: bytes.byteLength })
    },
  })
  // @snippet end ft-ws-channel
}

// @snippet start ft-ws-relay
export const addRelay = pikkuServices(async (_config, existing) => {
  // events published on one server reach listeners on the others
  existing?.eventHubRegistry?.add(
    new PgEventHubRelay(process.env.DATABASE_URL!),
    { topics: ['order:*'] }
  )
  return { ...existing } as never
})
// @snippet end ft-ws-relay

export async function followOrder(orderId: string) {
  // @snippet start ft-ws-client
  const socket = new PikkuWebSocket<'order-status'>(
    new WebSocket('wss://shop.example.com/orders/status')
  )
  const orders = socket.getRoute('type')

  orders.subscribe('subscribe', (update) => console.log(update))
  orders.send('subscribe', { orderId })
  // @snippet end ft-ws-client
}

// ---------------------------------------------------------------- RPC

// @snippet start ft-rpc-remote
export const stockLevel = pikkuSessionlessFunc({
  // part of this package's remote surface
  remote: true,
  input: z.object({ itemId: z.string() }),
  func: async (_services, { itemId }) => ({ itemId, stock: 12 }),
})
// @snippet end ft-rpc-remote

// @snippet start ft-rpc-agent
export const askAssistant = pikkuFunc({
  input: z.object({ message: z.string(), threadId: z.string() }),
  func: async (_services, { message, threadId }, { rpc, session }) =>
    rpc.agent.run('shopAssistant', {
      message,
      threadId,
      resourceId: session.userId,
    }),
})
// @snippet end ft-rpc-agent

export async function clientCalls(orderId: string, runId: string) {
  const pikkuRPC = new PikkuRPC()

  // @snippet start ft-rpc-client-workflow
  const run = await pikkuRPC.startWorkflow('refundWorkflow', {
    orderId,
    reason: 'damaged',
  })
  const status = await pikkuRPC.workflowStatus('refundWorkflow', runId)
  // @snippet end ft-rpc-client-workflow

  // @snippet start ft-rpc-client-agent
  // the generated agent routes answer agents marked expose: true
  const turn = { threadId: 'thread-123', resourceId: 'user-456' }

  const answer = await pikkuRPC.agent.run('shopAssistant', {
    ...turn,
    message: 'Do you have a USB hub?',
  })

  for await (const event of pikkuRPC.agent.stream('shopAssistant', {
    ...turn,
    message: 'And a cheaper one?',
  })) {
    console.log(event)
  }
  // @snippet end ft-rpc-client-agent

  // @snippet start ft-rpc-client-error
  try {
    await pikkuRPC.invoke('cancelOrder', { orderId })
  } catch (error) {
    if (error instanceof PikkuFetchError) {
      // the server's status, error name and message
      console.error(error.status, error.name, error.message)
    }
  }
  // @snippet end ft-rpc-client-error

  return { run, status, answer }
}

// ---------------------------------------------------------------- CLI

export const printLine = pikkuCLIRender<unknown>((_services, data) => {
  console.log(data)
})

export const timing = pikkuMiddleware(async ({ logger }, _wire, next) => {
  const start = Date.now()
  await next()
  logger.info({ ms: Date.now() - start })
})

export const wireCliSettings = () => {
  // @snippet start ft-cli-program
  wireCLI({
    program: 'shop',
    commands: { items: pikkuCLICommand({ func: listItems }) },
    // flags every command accepts
    options: {
      region: { description: 'Which warehouse', default: 'uk' },
    },
    // prints any command that has no renderer of its own
    render: printLine,
    middleware: [timing],
    // asks for a session on the remote connection
    auth: true,
    tags: ['admin'],
  })
  // @snippet end ft-cli-program

  // @snippet start ft-cli-command
  wireCLI({
    program: 'shop',
    commands: {
      item: pikkuCLICommand({
        func: getItem,
        parameters: '<itemId>',
        title: 'One item',
        description: 'Show one item',
        isDefault: true,
        hidden: false,
        middleware: [timing],
        auth: true,
        permissions: [isAuthenticated],
      }),
    },
  })
  // @snippet end ft-cli-command
}

export const exportItems = pikkuSessionlessFunc({
  input: z.object({ format: z.string(), limit: z.number().optional() }),
  func: async (_services, data) => data,
})

export const wireCliOptions = () => {
  // @snippet start ft-cli-options
  wireCLI({
    program: 'shop',
    commands: {
      export: pikkuCLICommand({
        func: exportItems,
        options: {
          format: {
            description: 'Output format',
            short: 'f',
            default: 'csv',
            choices: ['csv', 'json'],
          },
          // the type is read from the input; set it only when it cannot be
          limit: { description: 'How many rows', type: 'number' },
        },
      }),
    },
  })
  // @snippet end ft-cli-options
}

// @snippet start ft-http-order-error
export class OrderNotFoundError extends PikkuError {}

// thrown from cancelOrder, this answers 404 instead of 500
addError(OrderNotFoundError, { status: 404, message: 'Order not found' })
// @snippet end ft-http-order-error
