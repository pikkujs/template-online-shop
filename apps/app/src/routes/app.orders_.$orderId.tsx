import { createFileRoute } from '@tanstack/react-router'
import { OrderPage } from '@/pages/OrderPage'

// `orders_` (trailing underscore): the order sits at /app/orders/$orderId but
// renders in the app shell, not inside the orders list — that page has no
// <Outlet />, so a nested route under it would match and never appear.
export const Route = createFileRoute('/app/orders_/$orderId')({
  component: function OrderRoute() {
    const { orderId } = Route.useParams()
    return <OrderPage orderId={orderId} />
  },
})
