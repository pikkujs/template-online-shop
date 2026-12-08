/**
 * The generated clients for the typed SDKs page on pikku.dev, one per kind of call.
 * Every `@ts-expect-error` below is a call TypeScript refuses: if the generated types
 * stopped catching it, the directive itself would fail to compile.
 */
import { pikkuSessionlessFunc } from '#pikku/function'
import { PikkuFetch } from '#pikku/sdk/api/exposed/pikku-fetch.gen.js'
import { PikkuRPC } from '#pikku/sdk/api/exposed/pikku-rpc.gen.js'
import { PikkuWebSocket } from '#pikku/sdk/api/exposed/pikku-websocket.gen.js'
import { PikkuRealtime } from '#pikku/sdk/api/exposed/pikku-realtime.gen.js'
import { PikkuQueue } from '#pikku/sdk/api/exposed/pikku-queue.gen.js'

export async function sdkCalls(orderId: string) {
  // @snippet start sdk-rpc
  const rpc = new PikkuRPC()
  rpc.setServerUrl('https://shop.example.com/api')

  const order = await rpc.invoke('getOrder', { orderId })
  console.log(order.status, order.totalCents)

  // @ts-expect-error there is no function called getOrders
  await rpc.invoke('getOrders', { orderId })
  // @ts-expect-error getOrder takes an orderId, not an id
  await rpc.invoke('getOrder', { id: orderId })
  // @snippet end sdk-rpc

  // @snippet start sdk-fetch
  const http = new PikkuFetch()
  http.setServerUrl('https://shop.example.com/api')

  // the route as it is wired, with :orderId filled from the input
  const same = await http.get('/orders/:orderId', { orderId })
  await http.post('/orders/:orderId/cancel', { orderId })

  // @ts-expect-error /orders/:orderId/cancel is wired for POST only
  await http.get('/orders/:orderId/cancel', { orderId })
  // @snippet end sdk-fetch

  // @snippet start sdk-workflow
  const { runId } = await rpc.startWorkflow('refundWorkflow', {
    orderId,
    reason: 'arrived damaged',
  })
  // the status is the same shape for every workflow
  const run = await rpc.workflowStatus('refundWorkflow', runId)
  console.log(run.status)

  // @ts-expect-error refundWorkflow needs a reason
  await rpc.startWorkflow('refundWorkflow', { orderId })
  // @snippet end sdk-workflow

  // @snippet start sdk-agent
  const reply = await rpc.agent.run('shopAssistant', {
    message: 'Where is my order?',
    threadId: 'thread-123',
    resourceId: 'user-456',
  })
  // shopAssistant answers with a string
  console.log(reply.result.toUpperCase())

  // @ts-expect-error no agent is called helpDesk
  await rpc.agent.run('helpDesk', { message: 'Hello', threadId: 't', resourceId: 'r' })
  // @snippet end sdk-agent

  return { order, same, run, reply }
}

export function followOrder(orderId: string) {
  // @snippet start sdk-websocket
  const socket = new PikkuWebSocket<'order-status'>(
    new WebSocket('wss://shop.example.com/api/orders/status')
  )
  const orders = socket.getRoute('type')

  orders.send('subscribe', { orderId })

  // @ts-expect-error the order-status channel has no unsubscribe action
  orders.send('unsubscribe', { orderId })
  // @ts-expect-error subscribe takes an orderId
  orders.send('subscribe', { order: orderId })
  // @snippet end sdk-websocket
  return socket
}

export function watchRefund(workflowName: string, runId: string) {
  // @snippet start sdk-sse
  const realtime = new PikkuRealtime()
  realtime.setServerUrl('https://shop.example.com/api')

  // any route wired with sse: true; the path is a plain string
  const stream = realtime.subscribeToSSE<{ status: string }>(
    `/workflow/${workflowName}/status/${runId}/stream`,
    // the event type is the one you give it: nothing checks it against the server
    (event) => console.log(event.status)
  )
  // @snippet end sdk-sse
  return stream
}

// @snippet start sdk-queue
// A typed producer for the queues, for code that holds a queue service
export const queueReceipt = pikkuSessionlessFunc({
  func: async ({ queueService }, data: { orderId: string; userId: string }) => {
    const queues = new PikkuQueue(queueService!)
    const jobId = await queues.add('send-order-confirmation', data)

    // @ts-expect-error no worker reads a queue called send-receipt
    await queues.add('send-receipt', data)
    // @ts-expect-error the job needs a userId
    await queues.add('send-order-confirmation', { orderId: data.orderId })

    // the plain service takes any queue name, so this compiles
    await queueService!.add('send-receipt', data)
    return { jobId }
  },
})
// @snippet end sdk-queue

// @snippet start sdk-events
export const announceShipped = pikkuSessionlessFunc({
  func: async ({ eventHub }, { orderId }: { orderId: string }) => {
    await eventHub?.publish(`order:${orderId}`, { orderId, status: 'shipped' })

    // the topic is a string and the payload is unknown, so this compiles too
    await eventHub?.publish('ordr:typo', 42)
  },
})
// @snippet end sdk-events
