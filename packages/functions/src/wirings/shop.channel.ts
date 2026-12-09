import {
  defineChannelRoutes,
  wireChannel,
  pikkuChannelConnectionFunc,
  pikkuChannelDisconnectionFunc,
} from '#pikku/channel/pikku-channel-types.gen.js'
import { z } from 'zod'
import { pikkuFunc, pikkuRemoteChannelFunc, pikkuSubscribeFunc } from '#pikku/function'
import { isOrderOwner } from './shop.security.js'

// @snippet start channelLifecycle
export const onConnect = pikkuChannelConnectionFunc(
  async ({ logger }, _, { channel }) => {
    logger.info({ event: 'ws_connected', channelId: channel.channelId })
  }
)

export const onDisconnect = pikkuChannelDisconnectionFunc(
  async ({ logger }, _, { channel }) => {
    logger.info({ event: 'ws_disconnected', channelId: channel.channelId })
  }
)
// @snippet end channelLifecycle

// @snippet start orderStatusChannel
// @snippet start wireChannel
// The function returns the topic, so a client can only follow an order the
// permission lets it see. A channel leaves its topics when it disconnects.
export const subscribeToOrder = pikkuSubscribeFunc<{ orderId: string }, `order:${string}`>({
  scopes: ['orders:read'],
  permissions: { owner: isOrderOwner },
  func: async (_services, { orderId }) => `order:${orderId}`,
})
// @snippet end wireChannel
// @snippet end orderStatusChannel

// @snippet start channelWiring
wireChannel({
  name: 'order-status',
  route: '/orders/status',
  auth: true,
  onConnect,
  onDisconnect,
  onMessageWiring: {
    // @snippet start channelRoutes
    type: defineChannelRoutes({
      subscribe: subscribeToOrder,
    }),
    // @snippet end channelRoutes
  },
})
// @snippet end channelWiring

// @snippet start channelPubSub
// Publish from any HTTP handler to all WebSocket clients subscribed to that order.
// @coverage-unreachable the server-side push half of the order channel; it runs when the app pushes, not when anything calls it
export const notifyOrderShipped = pikkuFunc<{ orderId: string }, void>({
  func: async ({ eventHub, kysely }, { orderId }) => {
    await kysely
      .updateTable('order')
      .set({ status: 'shipped', updatedAt: new Date().toISOString() })
      .where('orderId', '=', orderId)
      .execute()

    await eventHub?.publish(`order:${orderId}`, { orderId, status: 'shipped' })
  },
})
// @snippet end channelPubSub

// @snippet start remoteChannelFunc
export const deliveryLocationOutput = z.object({
  postcode: z.string(),
  country: z.string(),
})

// The server owns the contract; the connected client owns the body.
// @coverage-unreachable declares a capability the browser answers; the server only ever calls it as channel.remote
export const deliveryLocation = pikkuRemoteChannelFunc({
  description: 'Read the delivery postcode and country saved in your browser',
  output: deliveryLocationOutput,
})
// @snippet end remoteChannelFunc
