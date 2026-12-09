import { pikkuWorkflowComplexFunc } from '#pikku/workflow/pikku-workflow-types.gen.js'

// @snippet start workflowComplexFunc
/**
 * The DSL cannot express "one step per order item", so this one is written in
 * TypeScript. `workflow.do` still records each call, so a resumed run replays
 * the loop without repeating the work it already did.
 */
export const refundOrderWorkflow = pikkuWorkflowComplexFunc<
  { orderId: string },
  { refunded: number }
>({
  title: 'Refund Order',
  tags: ['orders'],
  func: async (_services, { orderId }, { workflow }) => {
    const order = await workflow.do('Read the order', 'getOrder', { orderId })

    for (const item of order.items) {
      await workflow.do(`Restock ${item.itemId}`, 'onLowStock', {
        itemId: item.itemId,
        name: item.name,
        stock: item.quantity,
      })
    }

    await workflow.do('Cancel the order', 'cancelOrder', { orderId })

    return { refunded: order.items.length }
  },
})
// @snippet end workflowComplexFunc
