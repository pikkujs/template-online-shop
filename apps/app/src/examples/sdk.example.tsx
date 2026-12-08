import { usePikkuMutation, usePikkuQuery, useStartWorkflow } from '@sdk/api/pikku-react-query.gen'
import type { RPCInput, RPCOutput } from '@/pikku/types.gen'

// @snippet start sdk-react
export function OrderTotal({ orderId }: { orderId: string }) {
  const order = usePikkuQuery('getOrder', { orderId })
  const cancel = usePikkuMutation('cancelOrder')
  const refund = useStartWorkflow('refundWorkflow')

  // @ts-expect-error there is no function called getOrders
  usePikkuQuery('getOrders', { orderId })

  return order.data ? (
    <p>
      {order.data.totalCents / 100}
      <button onClick={() => cancel.mutate({ orderId })} />
      <button onClick={() => refund.mutate({ orderId, reason: 'damaged' })} />
    </p>
  ) : null
}
// @snippet end sdk-react

// @snippet start sdk-types
// a row type named from the function's own output schema
export type OrderLine = RPCOutput<'getOrder'>['items'][number]
// the shape a form must produce to call createOrder
export type NewOrder = RPCInput<'createOrder'>
// @snippet end sdk-types
